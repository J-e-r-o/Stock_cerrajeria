package com.cerrajeriaps;

import com.cerrajeriaps.dto.request.MovimientoLineaRequest;
import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.entity.StockId;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.MovimientoRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.interfaces.MovimientoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest(properties = {
        "app.initial-user.name=Test",
        "app.initial-user.email=test@example.com",
        "app.initial-user.password=test-password",
        "spring.datasource.url=jdbc:postgresql://localhost:5432/stock_test",
        "spring.datasource.username=postgres",
        "spring.datasource.password=postgres",
        "spring.datasource.driver-class-name=org.postgresql.Driver",
        "spring.flyway.clean-disabled=false",
        "spring.jpa.show-sql=false"
})
@Import(CleanDatabase.class)
class StockConcurrencyIntegrationTests {

    @Autowired
    private ArticuloRepository articuloRepository;
    @Autowired
    private AlmacenRepository almacenRepository;
    @Autowired
    private StockRepository stockRepository;
    @Autowired
    private PlatformTransactionManager transactionManager;
    @Autowired
    private MovimientoService movimientoService;
    @Autowired
    private MovimientoRepository movimientoRepository;
    @Autowired
    private MovimientoLineaRepository movimientoLineaRepository;

    @Test
    void concurrentCompleteSalesAllowOnlyOneSuccessAgainstLastUnit() throws Exception {
        Articulo articulo = createArticulo("CONCURRENT-SALES-" + System.nanoTime());
        Almacen almacen = createAlmacen("CONCURRENT-SALES-" + System.nanoTime());
        StockId stockId = new StockId(articulo.getId(), almacen.getId());
        createStock(articulo, almacen, stockId, 1);

        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successfulSales = new AtomicInteger();
        AtomicInteger rejectedSales = new AtomicInteger();
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<?> first = executor.submit(() ->
                    completeSale(articulo.getId(), almacen.getId(), ready, start, successfulSales, rejectedSales));
            Future<?> second = executor.submit(() ->
                    completeSale(articulo.getId(), almacen.getId(), ready, start, successfulSales, rejectedSales));
            ready.await();
            start.countDown();
            first.get();
            second.get();
        } finally {
            executor.shutdownNow();
        }

        assertEquals(1, successfulSales.get());
        assertEquals(1, rejectedSales.get());
        Integer remaining = transactions().execute(status ->
                stockRepository.findById(stockId).orElseThrow().getCantidad());
        assertEquals(Integer.valueOf(0), remaining);
    }

    @Test
    void insufficientCompleteSaleDoesNotPersistHeaderOrLines() {
        Articulo articulo = createArticulo("ROLLBACK-SALE-" + System.nanoTime());
        Almacen almacen = createAlmacen("ROLLBACK-SALE-" + System.nanoTime());
        StockId stockId = new StockId(articulo.getId(), almacen.getId());
        createStock(articulo, almacen, stockId, 1);

        long movimientosAntes = movimientoRepository.count();
        long lineasAntes = movimientoLineaRepository.count();

        MovimientoRequest venta = new MovimientoRequest();
        venta.setTipo("venta");
        venta.setAlmacenOrigenId(almacen.getId());
        venta.setCanal("mostrador");
        venta.setLineas(java.util.List.of(linea(articulo.getId(), 2)));

        try {
            movimientoService.create(venta, "test@example.com");
            throw new AssertionError("Se esperaba stock insuficiente");
        } catch (ResponseStatusException expected) {
            assertEquals(409, expected.getStatusCode().value());
        }

        assertEquals(movimientosAntes, movimientoRepository.count());
        assertEquals(lineasAntes, movimientoLineaRepository.count());
        Integer remaining = transactions().execute(status ->
                stockRepository.findById(stockId).orElseThrow().getCantidad());
        assertEquals(Integer.valueOf(1), remaining);
    }

    private void completeSale(Long articuloId,
                              Long almacenId,
                              CountDownLatch ready,
                              CountDownLatch start,
                              AtomicInteger successfulSales,
                              AtomicInteger rejectedSales) {
        ready.countDown();
        await(start);
        MovimientoRequest venta = new MovimientoRequest();
        venta.setTipo("venta");
        venta.setAlmacenOrigenId(almacenId);
        venta.setCanal("mostrador");
        venta.setLineas(java.util.List.of(linea(articuloId, 1)));
        try {
            movimientoService.create(venta, "test@example.com");
            successfulSales.incrementAndGet();
        } catch (ResponseStatusException ex) {
            rejectedSales.incrementAndGet();
        }
    }

    @Test
    void realMovementServiceRegistersEntradaAndVentaAndUpdatesStock() {
        Articulo articulo = createArticulo("MOVEMENT-" + System.nanoTime());
        Almacen almacen = createAlmacen("MOVEMENT-" + System.nanoTime());

        MovimientoRequest entrada = new MovimientoRequest();
        entrada.setTipo("entrada");
        entrada.setAlmacenDestinoId(almacen.getId());
        entrada.setLineas(java.util.List.of(linea(articulo.getId(), 5)));
        movimientoService.create(entrada, "test@example.com");

        MovimientoRequest venta = new MovimientoRequest();
        venta.setTipo("venta");
        venta.setAlmacenOrigenId(almacen.getId());
        venta.setCanal("mostrador");
        venta.setLineas(java.util.List.of(linea(articulo.getId(), 2)));
        movimientoService.create(venta, "test@example.com");

        Integer remaining = transactions().execute(status ->
                stockRepository.findById(new StockId(articulo.getId(), almacen.getId()))
                        .orElseThrow().getCantidad());
        assertEquals(Integer.valueOf(3), remaining);
    }

    private MovimientoLineaRequest linea(Long articuloId, int cantidad) {
        MovimientoLineaRequest linea = new MovimientoLineaRequest();
        linea.setArticuloId(articuloId);
        linea.setCantidad(cantidad);
        return linea;
    }

    private TransactionTemplate transactions() {
        return new TransactionTemplate(transactionManager);
    }

    @Test
    void onlyOneConcurrentWithdrawalCanUseTheLastUnit() throws Exception {
        Articulo articulo = new Articulo();
        articulo.setSku("TEST-" + System.nanoTime());
        articulo.setNombre("Artículo concurrente");
        articulo.setStockMinimo(0);
        articulo = articuloRepository.saveAndFlush(articulo);

        Almacen almacen = new Almacen();
        almacen.setCodigo("TEST-" + System.nanoTime());
        almacen.setNombre("Almacén concurrente");
        almacen = almacenRepository.saveAndFlush(almacen);

        StockId stockId = new StockId(articulo.getId(), almacen.getId());
        Stock stock = new Stock();
        stock.setId(stockId);
        stock.setArticulo(articulo);
        stock.setAlmacen(almacen);
        stock.setCantidad(1);
        stockRepository.saveAndFlush(stock);

        TransactionTemplate transactions = new TransactionTemplate(transactionManager);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successfulWithdrawals = new AtomicInteger();
        AtomicInteger insufficientStock = new AtomicInteger();
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<?> first = executor.submit(() -> withdraw(
                    transactions, stockId, ready, start, successfulWithdrawals, insufficientStock));
            Future<?> second = executor.submit(() -> withdraw(
                    transactions, stockId, ready, start, successfulWithdrawals, insufficientStock));
            ready.await();
            start.countDown();
            first.get();
            second.get();
        } finally {
            executor.shutdownNow();
        }

        assertEquals(1, successfulWithdrawals.get());
        assertEquals(1, insufficientStock.get());
        Integer remaining = transactions.execute(status ->
                stockRepository.findById(stockId).orElseThrow().getCantidad());
        assertEquals(Integer.valueOf(0), remaining);
    }

    @Test
    void nativeConditionalWithdrawalAllowsOnlyOneConcurrentSuccess() throws Exception {
        Articulo articulo = createArticulo("NATIVE-WITHDRAW-" + System.nanoTime());
        Almacen almacen = createAlmacen("NATIVE-WITHDRAW-" + System.nanoTime());
        StockId stockId = new StockId(articulo.getId(), almacen.getId());
        createStock(articulo, almacen, stockId, 1);

        TransactionTemplate transactions = new TransactionTemplate(transactionManager);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successfulWithdrawals = new AtomicInteger();
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<?> first = executor.submit(() ->
                    nativeWithdraw(transactions, articulo.getId(), almacen.getId(), ready, start, successfulWithdrawals));
            Future<?> second = executor.submit(() ->
                    nativeWithdraw(transactions, articulo.getId(), almacen.getId(), ready, start, successfulWithdrawals));
            ready.await();
            start.countDown();
            first.get();
            second.get();
        } finally {
            executor.shutdownNow();
        }

        assertEquals(1, successfulWithdrawals.get());
        Integer remaining = transactions.execute(status ->
                stockRepository.findById(stockId).orElseThrow().getCantidad());
        assertEquals(Integer.valueOf(0), remaining);
    }

    @Test
    void concurrentInitialStockCreationIsSummedByUpsert() throws Exception {
        Articulo articulo = createArticulo("NATIVE-UPSERT-" + System.nanoTime());
        Almacen almacen = createAlmacen("NATIVE-UPSERT-" + System.nanoTime());
        StockId stockId = new StockId(articulo.getId(), almacen.getId());
        TransactionTemplate transactions = new TransactionTemplate(transactionManager);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);

        try {
            Future<?> first = executor.submit(() ->
                    nativeAdd(transactions, articulo.getId(), almacen.getId(), 10, ready, start));
            Future<?> second = executor.submit(() ->
                    nativeAdd(transactions, articulo.getId(), almacen.getId(), 10, ready, start));
            ready.await();
            start.countDown();
            first.get();
            second.get();
        } finally {
            executor.shutdownNow();
        }

        Integer cantidad = transactions.execute(status ->
                stockRepository.findById(stockId).orElseThrow().getCantidad());
        assertEquals(Integer.valueOf(20), cantidad);
    }

    private Articulo createArticulo(String sku) {
        Articulo articulo = new Articulo();
        articulo.setSku(sku);
        articulo.setNombre("Artículo PostgreSQL");
        articulo.setStockMinimo(0);
        return articuloRepository.saveAndFlush(articulo);
    }

    private Almacen createAlmacen(String codigo) {
        Almacen almacen = new Almacen();
        almacen.setCodigo(codigo);
        almacen.setNombre("Almacén PostgreSQL");
        return almacenRepository.saveAndFlush(almacen);
    }

    private void createStock(Articulo articulo, Almacen almacen, StockId stockId, int cantidad) {
        Stock stock = new Stock();
        stock.setId(stockId);
        stock.setArticulo(articulo);
        stock.setAlmacen(almacen);
        stock.setCantidad(cantidad);
        stockRepository.saveAndFlush(stock);
    }

    private void nativeWithdraw(TransactionTemplate transactions,
                                Long articuloId,
                                Long almacenId,
                                CountDownLatch ready,
                                CountDownLatch start,
                                AtomicInteger successfulWithdrawals) {
        ready.countDown();
        await(start);
        transactions.executeWithoutResult(status -> {
            int updated = stockRepository.subtractIfEnough(articuloId, almacenId, 1);
            if (updated == 1) {
                successfulWithdrawals.incrementAndGet();
            } else {
                status.setRollbackOnly();
            }
        });
    }

    private void nativeAdd(TransactionTemplate transactions,
                           Long articuloId,
                           Long almacenId,
                           int cantidad,
                           CountDownLatch ready,
                           CountDownLatch start) {
        ready.countDown();
        await(start);
        transactions.executeWithoutResult(status ->
                stockRepository.addOrCreate(articuloId, almacenId, cantidad));
    }

    private void await(CountDownLatch latch) {
        try {
            latch.await();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(ex);
        }
    }

    private void withdraw(TransactionTemplate transactions,
                          StockId stockId,
                          CountDownLatch ready,
                          CountDownLatch start,
                          AtomicInteger successfulWithdrawals,
                          AtomicInteger insufficientStock) {
        ready.countDown();
        try {
            start.await();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(ex);
        }

        try {
            transactions.executeWithoutResult(status -> {
                Stock locked = stockRepository.findByIdForUpdate(stockId).orElseThrow();
                if (locked.getCantidad() < 1) {
                    insufficientStock.incrementAndGet();
                    status.setRollbackOnly();
                    return;
                }
                locked.setCantidad(locked.getCantidad() - 1);
                stockRepository.saveAndFlush(locked);
                successfulWithdrawals.incrementAndGet();
            });
        } catch (RuntimeException ex) {
            if (ex.getMessage() != null && ex.getMessage().contains("stock")) {
                insufficientStock.incrementAndGet();
            } else {
                throw ex;
            }
        }
    }
}
