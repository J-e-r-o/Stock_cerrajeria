package com.cerrajeriaps;

import com.cerrajeriaps.dto.request.MovimientoLineaRequest;
import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Movimiento;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.ArticuloProveedorRepository;
import com.cerrajeriaps.repository.ClienteRepository;
import com.cerrajeriaps.repository.ConfiguracionRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.MovimientoRepository;
import com.cerrajeriaps.repository.ProveedorRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.MovimientoServiceImpl;
import com.cerrajeriaps.service.PriceFormulaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MovimientoServiceTests {

    @Mock
    private MovimientoRepository movimientoRepository;
    @Mock
    private MovimientoLineaRepository lineaRepository;
    @Mock
    private ArticuloRepository articuloRepository;
    @Mock
    private AlmacenRepository almacenRepository;
    @Mock
    private ClienteRepository clienteRepository;
    @Mock
    private ProveedorRepository proveedorRepository;
    @Mock
    private ArticuloProveedorRepository articuloProveedorRepository;
    @Mock
    private StockRepository stockRepository;
    @Mock
    private ConfiguracionRepository configuracionRepository;

    @Mock
    private UserRepository userRepository;

    private MovimientoServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new MovimientoServiceImpl(
                movimientoRepository,
                lineaRepository,
                articuloRepository,
                almacenRepository,
                clienteRepository,
                proveedorRepository,
                articuloProveedorRepository,
                stockRepository,
                new PriceFormulaService(configuracionRepository, articuloRepository),
                userRepository);
        // Lenient: the rejected requests never get to ask for the user
        lenient().when(userRepository.findByEmail("ana@test.local"))
                .thenReturn(Optional.of(User.builder().name("Ana").email("ana@test.local").build()));
    }

    @Test
    void rejectsEntradaWithOrigin() {
        MovimientoRequest request = baseRequest("entrada");
        request.setAlmacenOrigenId(1L);
        request.setAlmacenDestinoId(2L);

        assertThrows(ResponseStatusException.class, () -> service.create(request, "ana@test.local"));
    }

    @Test
    void rejectsInvalidType() {
        MovimientoRequest request = baseRequest("desconocido");

        assertThrows(ResponseStatusException.class, () -> service.create(request, "ana@test.local"));
    }

    @Test
    void rejectsSaleWhenStockIsInsufficient() {
        MovimientoRequest request = baseRequest("venta");
        request.setAlmacenOrigenId(1L);
        request.setAlmacenDestinoId(null);

        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Almacen almacen = new Almacen();
        almacen.setId(1L);
        Movimiento movimiento = new Movimiento();
        movimiento.setId(99L);
        movimiento.setTipo("venta");
        movimiento.setAlmacenOrigen(almacen);

        when(almacenRepository.findById(1L)).thenReturn(Optional.of(almacen));
        when(movimientoRepository.save(any(Movimiento.class))).thenAnswer(invocation -> {
            Movimiento saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(stockRepository.subtractIfEnough(10L, 1L, 2)).thenReturn(0);

        assertThrows(ResponseStatusException.class, () -> service.create(request, "ana@test.local"));
    }

    @Test
    void rejectsEntradaWithUnassociatedProvider() {
        MovimientoRequest request = baseRequest("entrada");
        request.setAlmacenDestinoId(2L);
        request.getLineas().get(0).setProveedorId(20L);
        when(articuloProveedorRepository.existsById(
                new com.cerrajeriaps.entity.ArticuloProveedorId(10L, 20L))).thenReturn(false);

        assertThrows(ResponseStatusException.class, () -> service.create(request, "ana@test.local"));
    }

    @Test
    void onlyAjusteAcceptsZero() {
        MovimientoRequest venta = baseRequest("venta");
        venta.setAlmacenOrigenId(1L);
        venta.getLineas().get(0).setCantidad(0);
        assertThrows(ResponseStatusException.class, () -> service.create(venta, "ana@test.local"));

        Almacen almacen = new Almacen();
        almacen.setId(1L);
        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Movimiento saved = new Movimiento();
        saved.setId(99L);
        saved.setTipo("ajuste");
        saved.setAlmacenOrigen(almacen);
        when(almacenRepository.findById(1L)).thenReturn(Optional.of(almacen));
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(movimientoRepository.save(any(Movimiento.class))).thenReturn(saved);
        when(movimientoRepository.findById(99L)).thenReturn(Optional.of(saved));
        MovimientoRequest ajuste = baseRequest("ajuste");
        ajuste.setAlmacenOrigenId(1L);
        ajuste.getLineas().get(0).setCantidad(0);

        service.create(ajuste, "ana@test.local");

        verify(stockRepository).setExact(10L, 1L, 0);
    }

    @Test
    void purchasePriceMovesOnlyTheSalePricesThatFollowTheFormula() {
        Articulo articulo = new Articulo();
        articulo.setMoneda("pesos");
        articulo.setUltimoPrecioCompra(new java.math.BigDecimal("100"));
        articulo.setPrecioVentaEfectivo(new java.math.BigDecimal("166.00"));
        articulo.setPrecioVentaTarjeta(new java.math.BigDecimal("250.00"));

        new PriceFormulaService(configuracionRepository, articuloRepository)
                .changePurchasePrice(articulo, new java.math.BigDecimal("200"));

        assertEquals(new java.math.BigDecimal("332"), articulo.getPrecioVentaEfectivo());
        assertEquals(new java.math.BigDecimal("250.00"), articulo.getPrecioVentaTarjeta());
    }

    @Test
    void purchasePriceRoundsFormulaPricesForPesosButNotDollars() {
        Articulo pesos = new Articulo();
        pesos.setMoneda("pesos");
        pesos.setUltimoPrecioCompra(new java.math.BigDecimal("100"));
        pesos.setPrecioVentaEfectivo(new java.math.BigDecimal("166"));

        Articulo dolares = new Articulo();
        dolares.setMoneda("dolares");
        dolares.setUltimoPrecioCompra(new java.math.BigDecimal("100"));
        dolares.setPrecioVentaEfectivo(new java.math.BigDecimal("166"));

        PriceFormulaService formulas = new PriceFormulaService(configuracionRepository, articuloRepository);
        formulas.changePurchasePrice(pesos, new java.math.BigDecimal("100.50"));
        formulas.changePurchasePrice(dolares, new java.math.BigDecimal("100.50"));

        assertEquals(new java.math.BigDecimal("167"), pesos.getPrecioVentaEfectivo());
        assertEquals(new java.math.BigDecimal("166.83"), dolares.getPrecioVentaEfectivo());
    }

    @Test
    void updatesLastPurchasePriceOnEntrada() {
        MovimientoRequest request = baseRequest("entrada");
        request.setAlmacenDestinoId(2L);
        request.getLineas().get(0).setPrecioUnitario(new java.math.BigDecimal("125.50"));

        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Almacen destino = new Almacen();
        destino.setId(2L);

        when(almacenRepository.findById(2L)).thenReturn(Optional.of(destino));
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        Movimiento savedMovimiento = new Movimiento();
        savedMovimiento.setId(99L);
        savedMovimiento.setTipo("entrada");
        savedMovimiento.setAlmacenDestino(destino);
        when(movimientoRepository.save(any(Movimiento.class))).thenAnswer(invocation -> {
            Movimiento saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
        when(movimientoRepository.findById(99L)).thenReturn(Optional.of(savedMovimiento));

        service.create(request, "ana@test.local");

        assertEquals(new java.math.BigDecimal("125.50"), articulo.getUltimoPrecioCompra());
    }

    @Test
    void appliesTransferToOriginAndDestination() {
        MovimientoRequest request = baseRequest("transferencia");
        request.setAlmacenOrigenId(1L);
        request.setAlmacenDestinoId(2L);

        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Almacen origen = new Almacen();
        origen.setId(1L);
        Almacen destino = new Almacen();
        destino.setId(2L);
        Movimiento savedMovimiento = new Movimiento();
        savedMovimiento.setId(99L);
        savedMovimiento.setTipo("transferencia");
        savedMovimiento.setAlmacenOrigen(origen);
        savedMovimiento.setAlmacenDestino(destino);

        when(almacenRepository.findById(1L)).thenReturn(Optional.of(origen));
        when(almacenRepository.findById(2L)).thenReturn(Optional.of(destino));
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(movimientoRepository.save(any(Movimiento.class))).thenAnswer(invocation -> {
            Movimiento saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
        when(movimientoRepository.findById(99L)).thenReturn(Optional.of(savedMovimiento));
        when(stockRepository.subtractIfEnough(10L, 1L, 2)).thenReturn(1);

        service.create(request, "ana@test.local");

        verify(stockRepository).subtractIfEnough(10L, 1L, 2);
        verify(stockRepository).addOrCreate(10L, 2L, 2);
    }

    @Test
    void appliesAjusteToOriginAsExactCount() {
        MovimientoRequest request = baseRequest("ajuste");
        request.setAlmacenOrigenId(1L);

        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Almacen almacen = new Almacen();
        almacen.setId(1L);
        Movimiento savedMovimiento = new Movimiento();
        savedMovimiento.setId(99L);
        savedMovimiento.setTipo("ajuste");
        savedMovimiento.setAlmacenOrigen(almacen);

        when(almacenRepository.findById(1L)).thenReturn(Optional.of(almacen));
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(movimientoRepository.save(any(Movimiento.class))).thenAnswer(invocation -> {
            Movimiento saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
        when(movimientoRepository.findById(99L)).thenReturn(Optional.of(savedMovimiento));

        service.create(request, "ana@test.local");

        verify(stockRepository).setExact(10L, 1L, 2);
    }

    @Test
    void appliesAjusteToDestinationAsExactCount() {
        MovimientoRequest request = baseRequest("ajuste");
        request.setAlmacenDestinoId(2L);

        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Almacen almacen = new Almacen();
        almacen.setId(2L);
        Movimiento savedMovimiento = new Movimiento();
        savedMovimiento.setId(99L);
        savedMovimiento.setTipo("ajuste");
        savedMovimiento.setAlmacenDestino(almacen);

        when(almacenRepository.findById(2L)).thenReturn(Optional.of(almacen));
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(movimientoRepository.save(any(Movimiento.class))).thenAnswer(invocation -> {
            Movimiento saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
        when(movimientoRepository.findById(99L)).thenReturn(Optional.of(savedMovimiento));

        service.create(request, "ana@test.local");

        verify(stockRepository).setExact(10L, 2L, 2);
    }

    @Test
    void warnsAboutDuplicateChannelOrderWithoutBlocking() {
        MovimientoRequest request = baseRequest("venta");
        request.setAlmacenOrigenId(1L);
        request.setCanal("mercado_libre");
        request.setNroOrden("ML-123");

        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Almacen almacen = new Almacen();
        almacen.setId(1L);
        Movimiento savedMovimiento = new Movimiento();
        savedMovimiento.setId(99L);
        savedMovimiento.setTipo("venta");
        savedMovimiento.setAlmacenOrigen(almacen);
        savedMovimiento.setCanal("mercado_libre");
        savedMovimiento.setNroOrden("ML-123");

        when(almacenRepository.findById(1L)).thenReturn(Optional.of(almacen));
        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(movimientoRepository.save(any(Movimiento.class))).thenAnswer(invocation -> {
            Movimiento saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });
        when(movimientoRepository.findById(99L)).thenReturn(Optional.of(savedMovimiento));
        when(movimientoRepository.findByCanalAndNroOrden("mercado_libre", "ML-123"))
                .thenReturn(List.of(savedMovimiento));
        when(stockRepository.subtractIfEnough(10L, 1L, 2)).thenReturn(1);

        var response = service.create(request, "ana@test.local");

        assertEquals("Posible orden duplicada para canal y número de orden", response.getAdvertencia());
    }

    private MovimientoRequest baseRequest(String tipo) {
        MovimientoRequest request = new MovimientoRequest();
        request.setTipo(tipo);
        MovimientoLineaRequest linea = new MovimientoLineaRequest();
        linea.setArticuloId(10L);
        linea.setCantidad(2);
        request.setLineas(List.of(linea));
        return request;
    }
}
