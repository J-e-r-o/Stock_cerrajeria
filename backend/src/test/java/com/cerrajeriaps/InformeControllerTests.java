package com.cerrajeriaps;

import com.cerrajeriaps.controller.InformeController;
import com.cerrajeriaps.controller.InformeController.*;
import com.cerrajeriaps.entity.*;
import com.cerrajeriaps.repository.ArticuloCategoriaRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.MovimientoRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.PriceFormulaService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class InformeControllerTests {

    @Test
    void daysAreCutAtMidnightInUruguay() {
        MovimientoRepository movimientos = mock(MovimientoRepository.class);
        InformeController controller = new InformeController(movimientos, mock(MovimientoLineaRepository.class),
                mock(ArticuloCategoriaRepository.class), mock(StockRepository.class), new PriceFormulaService(null, null));

        controller.find(LocalDate.of(2026, 12, 25), LocalDate.of(2026, 12, 25));

        ArgumentCaptor<OffsetDateTime> inicio = ArgumentCaptor.forClass(OffsetDateTime.class);
        ArgumentCaptor<OffsetDateTime> fin = ArgumentCaptor.forClass(OffsetDateTime.class);
        verify(movimientos).findByFechaBetween(inicio.capture(), fin.capture());
        // 00:00 in Uruguay is 03:00 UTC: a sale at 22:00 on the 25th belongs to the 25th
        assertEquals(Instant.parse("2026-12-25T03:00:00Z"), inicio.getValue().toInstant());
        assertEquals(Instant.parse("2026-12-26T03:00:00Z"), fin.getValue().toInstant());
    }

    @Test
    void salesAndStockAreGroupedByCategoryAndMovementsAreValued() {
        Articulo candado = articulo(1, "100", "166");
        Articulo llave = articulo(2, "10", "20");
        Movimiento venta = movimiento(1, "venta");
        Movimiento entrada = movimiento(2, "entrada");
        Movimiento perdida = movimiento(3, "perdida");
        Movimiento transferencia = movimiento(4, "transferencia");
        MovimientoRepository movimientos = mock(MovimientoRepository.class);
        when(movimientos.findByFechaBetween(any(), any()))
                .thenReturn(List.of(venta, entrada, perdida, transferencia));
        MovimientoLineaRepository lineas = mock(MovimientoLineaRepository.class);
        when(lineas.findAll()).thenReturn(List.of(
                linea(venta, candado, 2, "150"),
                // Saved without a price: the current one of the article
                linea(venta, llave, 3, null),
                linea(entrada, llave, 5, null),
                linea(perdida, candado, 1, null),
                linea(transferencia, candado, 9, null),
                // Of another period
                linea(movimiento(5, "venta"), candado, 7, "150")));
        ArticuloCategoriaRepository categorias = mock(ArticuloCategoriaRepository.class);
        // In two categories: it counts in both
        when(categorias.findAll()).thenReturn(List.of(categoria(candado, "Candados"), categoria(candado, "Ofertas")));
        StockRepository stock = mock(StockRepository.class);
        when(stock.findAll()).thenReturn(List.of(stock(candado, 4), stock(candado, 6), stock(llave, 1)));

        var informe = new InformeController(movimientos, lineas, categorias, stock, new PriceFormulaService(null, null))
                .find(LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));

        assertEquals(List.of(
                new CategoriaValorResponse("Candados", 2, new BigDecimal("300")),
                new CategoriaValorResponse("Ofertas", 2, new BigDecimal("300")),
                new CategoriaValorResponse("Sin categoría", 3, new BigDecimal("60"))), informe.ventasPorCategoria());
        assertEquals(List.of(
                new CategoriaCantidadResponse("Candados", 10),
                new CategoriaCantidadResponse("Ofertas", 10),
                new CategoriaCantidadResponse("Sin categoría", 1)), informe.distribucionStockPorCategoria());
        // 5 x 10 in; 2 x 150 + 3 x 20 + 1 x 166 out. A transfer is neither
        assertEquals(List.of(
                new MovimientoValorResponse("Entradas", 5, new BigDecimal("50")),
                new MovimientoValorResponse("Salidas", 6, new BigDecimal("526"))), informe.entradasYSalidas());
    }

    private static Articulo articulo(long id, String compra, String efectivo) {
        Articulo articulo = new Articulo();
        articulo.setId(id);
        articulo.setUltimoPrecioCompra(new BigDecimal(compra));
        articulo.setPrecioVentaEfectivo(new BigDecimal(efectivo));
        return articulo;
    }

    private static Movimiento movimiento(long id, String tipo) {
        Movimiento movimiento = new Movimiento();
        movimiento.setId(id);
        movimiento.setTipo(tipo);
        return movimiento;
    }

    private static MovimientoLinea linea(Movimiento movimiento, Articulo articulo, int cantidad, String precio) {
        MovimientoLinea linea = new MovimientoLinea();
        linea.setMovimiento(movimiento);
        linea.setArticulo(articulo);
        linea.setCantidad(cantidad);
        linea.setPrecioUnitario(precio == null ? null : new BigDecimal(precio));
        return linea;
    }

    private static ArticuloCategoria categoria(Articulo articulo, String nombre) {
        Categoria categoria = new Categoria();
        categoria.setNombre(nombre);
        ArticuloCategoria relacion = new ArticuloCategoria();
        relacion.setArticulo(articulo);
        relacion.setCategoria(categoria);
        return relacion;
    }

    private static Stock stock(Articulo articulo, int cantidad) {
        Stock stock = new Stock();
        stock.setArticulo(articulo);
        stock.setCantidad(cantidad);
        return stock;
    }
}
