package com.cerrajeriaps.controller;

import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.ArticuloProveedor;
import com.cerrajeriaps.entity.Movimiento;
import com.cerrajeriaps.entity.MovimientoLinea;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.repository.ArticuloProveedorRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.MovimientoRepository;
import com.cerrajeriaps.repository.StockRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;

@RestController
@RequestMapping("/api/v1/reposicion")
public class ReposicionController {
    private final ArticuloRepository articuloRepository;
    private final StockRepository stockRepository;
    private final ArticuloProveedorRepository articuloProveedorRepository;
    private final MovimientoRepository movimientoRepository;
    private final MovimientoLineaRepository movimientoLineaRepository;

    public ReposicionController(ArticuloRepository articuloRepository, StockRepository stockRepository,
                                ArticuloProveedorRepository articuloProveedorRepository,
                                MovimientoRepository movimientoRepository,
                                MovimientoLineaRepository movimientoLineaRepository) {
        this.articuloRepository = articuloRepository;
        this.stockRepository = stockRepository;
        this.articuloProveedorRepository = articuloProveedorRepository;
        this.movimientoRepository = movimientoRepository;
        this.movimientoLineaRepository = movimientoLineaRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<AlertaReposicionResponse> findAlarmas() {
        Map<Long, Integer> stockPorArticulo = new HashMap<>();
        for (Stock stock : stockRepository.findAll()) {
            if (stock.getArticulo() != null) {
                stockPorArticulo.merge(stock.getArticulo().getId(), stock.getCantidad(), Integer::sum);
            }
        }

        return articuloRepository.findAll().stream()
                .filter(articulo -> !"inactivo".equals(articulo.getEstado()))
                .map(articulo -> crearAlerta(articulo, stockPorArticulo.getOrDefault(articulo.getId(), 0)))
                .filter(java.util.Objects::nonNull)
                .sorted(Comparator
                        .comparing((AlertaReposicionResponse alerta) -> alerta.tipo().equals("SIN_STOCK") ? 0 : 1)
                        .thenComparing(AlertaReposicionResponse::nombre))
                .toList();
    }

    @GetMapping("/sugerencias")
    @Transactional(readOnly = true)
    public List<SugerenciaCompraResponse> findSugerencias() {
        int diasPeriodo = 90;
        OffsetDateTime desde = OffsetDateTime.now().minusDays(diasPeriodo);
        Map<Long, Integer> ventasPorArticulo = new HashMap<>();
        for (Movimiento movimiento : movimientoRepository.findByTipo("venta")) {
            if (movimiento.getFecha() != null && movimiento.getFecha().isBefore(desde)) continue;
            for (MovimientoLinea linea : movimientoLineaRepository.findByMovimiento_Id(movimiento.getId())) {
                ventasPorArticulo.merge(linea.getArticulo().getId(), linea.getCantidad(), Integer::sum);
            }
        }
        Map<Long, Integer> stockPorArticulo = new HashMap<>();
        for (Stock stock : stockRepository.findAll()) {
            if (stock.getArticulo() != null) {
                stockPorArticulo.merge(stock.getArticulo().getId(), stock.getCantidad(), Integer::sum);
            }
        }

        return articuloRepository.findAll().stream()
                .filter(articulo -> !"inactivo".equals(articulo.getEstado()))
                .map(articulo -> crearSugerencia(articulo,
                        stockPorArticulo.getOrDefault(articulo.getId(), 0),
                        ventasPorArticulo.getOrDefault(articulo.getId(), 0),
                        diasPeriodo))
                .filter(java.util.Objects::nonNull)
                .sorted(Comparator.comparing(SugerenciaCompraResponse::nombre))
                .toList();
    }

    private SugerenciaCompraResponse crearSugerencia(Articulo articulo, int stock, int ventas, int diasPeriodo) {
        ArticuloProveedor proveedorSeleccionado = articuloProveedorRepository.findByArticulo_Id(articulo.getId())
                .stream()
                .filter(relacion -> relacion.getProveedor() != null
                        && relacion.getProveedor().getPlazoEntregaDias() != null
                        && relacion.getProveedor().getPlazoEntregaDias() > 0)
                .min(Comparator.comparingInt(relacion -> relacion.getProveedor().getPlazoEntregaDias()))
                .orElse(null);
        if (proveedorSeleccionado == null || ventas <= 0) return null;

        int minimo = articulo.getStockMinimo() == null ? 0 : articulo.getStockMinimo();
        double demandaDiaria = (double) ventas / diasPeriodo;
        int plazo = proveedorSeleccionado.getProveedor().getPlazoEntregaDias();
        int puntoReposicion = (int) Math.ceil(demandaDiaria * plazo) + minimo;
        int stockObjetivo = puntoReposicion;
        int cantidadComprar = Math.max(0, stockObjetivo - stock);
        if (stock > puntoReposicion) return null;

        int diasFrecuencia = demandaDiaria > 0
                ? (int) Math.max(1, Math.ceil(puntoReposicion / demandaDiaria))
                : 0;
        return new SugerenciaCompraResponse(
                articulo.getId(), articulo.getSku(), articulo.getNombre(),
                proveedorSeleccionado.getProveedor().getNombre(), plazo,
                round(demandaDiaria), puntoReposicion, stockObjetivo, stock,
                cantidadComprar, diasFrecuencia);
    }

    private BigDecimal round(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }

    private AlertaReposicionResponse crearAlerta(Articulo articulo, int stock) {
        int minimo = articulo.getStockMinimo() == null ? 0 : articulo.getStockMinimo();
        if (stock == 0) {
            return new AlertaReposicionResponse(
                    articulo.getId(), articulo.getSku(), articulo.getNombre(),
                    articulo.getMarca(), "SIN_STOCK",
                    stock, minimo, Math.max(minimo - stock, 0));
        }
        if (stock <= minimo) {
            return new AlertaReposicionResponse(
                    articulo.getId(), articulo.getSku(), articulo.getNombre(),
                    articulo.getMarca(), "STOCK_BAJO",
                    stock, minimo, Math.max(minimo - stock, 0));
        }
        return null;
    }

    public record AlertaReposicionResponse(
            Long articuloId,
            String sku,
            String nombre,
            String marca,
            String tipo,
            int stock,
            int stockMinimo,
            int cantidadSugerida
    ) {}

    public record SugerenciaCompraResponse(
            Long articuloId,
            String sku,
            String nombre,
            String proveedor,
            int plazoEntregaDias,
            BigDecimal demandaDiaria,
            int puntoReposicion,
            int stockObjetivo,
            int stockActual,
            int cantidadComprar,
            int diasFrecuenciaEstimada
    ) {}
}
