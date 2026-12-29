package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.response.DashboardResponse;
import com.cerrajeriaps.dto.response.DashboardResponse.ProductoStockResponse;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.PriceFormulaService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {
    private final ArticuloRepository articuloRepository;
    private final StockRepository stockRepository;
    private final PriceFormulaService formulas;

    public DashboardController(ArticuloRepository articuloRepository, StockRepository stockRepository,
                               PriceFormulaService formulas) {
        this.articuloRepository = articuloRepository;
        this.stockRepository = stockRepository;
        this.formulas = formulas;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public DashboardResponse find() {
        List<Articulo> articulos = articuloRepository.findAll();
        Map<Long, Integer> stockPorArticulo = new HashMap<>();
        for (Stock stock : stockRepository.findAll()) {
            if (stock.getArticulo() != null) {
                stockPorArticulo.merge(stock.getArticulo().getId(), stock.getCantidad(), Integer::sum);
            }
        }

        BigDecimal valorStock = BigDecimal.ZERO;
        for (Articulo articulo : articulos) {
            if (articulo.getUltimoPrecioCompra() != null) {
                valorStock = valorStock.add(
                        formulas.toPesos(articulo, articulo.getUltimoPrecioCompra())
                                .multiply(BigDecimal.valueOf(stockPorArticulo.getOrDefault(articulo.getId(), 0))));
            }
        }

        List<ProductoStockResponse> resumenProductos = articulos.stream()
                .filter(articulo -> !"inactivo".equals(articulo.getEstado()))
                .map(articulo -> new ProductoStockResponse(
                        articulo.getId(),
                        articulo.getSku(),
                        articulo.getNombre(),
                        stockPorArticulo.getOrDefault(articulo.getId(), 0),
                        articulo.getStockMinimo()))
                .sorted(Comparator.comparing(ProductoStockResponse::nombre))
                .toList();

        List<ProductoStockResponse> topProductos = resumenProductos.stream()
                .sorted(Comparator.comparingInt(ProductoStockResponse::stock).reversed()
                        .thenComparing(ProductoStockResponse::nombre))
                .limit(5)
                .toList();

        List<ProductoStockResponse> alertasStock = resumenProductos.stream()
                .filter(producto -> producto.stock() <= producto.stockMinimo())
                .sorted(Comparator.comparingInt(ProductoStockResponse::stock)
                        .thenComparing(ProductoStockResponse::nombre))
                .toList();

        return new DashboardResponse(
                valorStock,
                resumenProductos.size(),
                alertasStock.size(),
                topProductos,
                alertasStock);
    }
}
