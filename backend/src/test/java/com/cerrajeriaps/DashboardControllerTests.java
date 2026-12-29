package com.cerrajeriaps;

import com.cerrajeriaps.controller.DashboardController;
import com.cerrajeriaps.dto.response.DashboardResponse.ProductoStockResponse;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.PriceFormulaService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class DashboardControllerTests {

    @Test
    void addsUpTheWarehousesAndAlertsFromTheMinimum() {
        Articulo a = articulo(1, "A", "10.50", 3);
        Articulo b = articulo(2, "B", "2", 0);
        Articulo sinCosto = articulo(3, "C", null, 8);
        Articulo sinStock = articulo(4, "D", "5", 0);
        Articulo e = articulo(5, "E", "1", 0);
        Articulo f = articulo(6, "F", "1", 0);
        Articulo inactivo = articulo(7, "G", "100", 5);
        inactivo.setEstado("inactivo");
        ArticuloRepository articulos = mock(ArticuloRepository.class);
        when(articulos.findAll()).thenReturn(List.of(f, e, sinStock, sinCosto, b, a, inactivo));
        StockRepository stock = mock(StockRepository.class);
        when(stock.findAll()).thenReturn(List.of(
                stock(a, 1), stock(a, 2), stock(b, 20), stock(sinCosto, 7), stock(e, 1), stock(f, 1), stock(inactivo, 1)));

        var panel = new DashboardController(articulos, stock, new PriceFormulaService(null, articulos)).find();

        // 3 x 10.50 + 20 x 2 + 1 + 1, and the inactive one: it is still in the shop
        assertEquals(new BigDecimal("173.50"), panel.valorStock());
        assertEquals(6, panel.cantidadArticulos());
        assertEquals(List.of("B", "C", "A", "E", "F"), nombres(panel.topProductos()));
        // Exactly the minimum also alerts, with the lowest stock first
        assertEquals(List.of("D", "A", "C"), nombres(panel.alertasStock()));
        assertEquals(3, panel.articulosConPocoStock());
    }

    private static List<String> nombres(List<ProductoStockResponse> productos) {
        return productos.stream().map(ProductoStockResponse::nombre).toList();
    }

    private static Articulo articulo(long id, String nombre, String compra, int minimo) {
        Articulo articulo = new Articulo();
        articulo.setId(id);
        articulo.setSku(nombre);
        articulo.setNombre(nombre);
        articulo.setUltimoPrecioCompra(compra == null ? null : new BigDecimal(compra));
        articulo.setStockMinimo(minimo);
        return articulo;
    }

    private static Stock stock(Articulo articulo, int cantidad) {
        Stock stock = new Stock();
        stock.setArticulo(articulo);
        stock.setCantidad(cantidad);
        return stock;
    }
}
