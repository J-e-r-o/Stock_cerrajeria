package com.cerrajeriaps.controller;

import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.ArticuloCategoria;
import com.cerrajeriaps.entity.Movimiento;
import com.cerrajeriaps.entity.MovimientoLinea;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.repository.ArticuloCategoriaRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.MovimientoRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.PriceFormulaService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;

@RestController
@RequestMapping("/api/v1/informes")
public class InformeController {
    // The shop's day, whatever the time zone of the server
    private static final ZoneId URUGUAY = ZoneId.of("America/Montevideo");

    private final MovimientoRepository movimientoRepository;
    private final MovimientoLineaRepository movimientoLineaRepository;
    private final ArticuloCategoriaRepository articuloCategoriaRepository;
    private final StockRepository stockRepository;
    private final PriceFormulaService formulas;

    public InformeController(MovimientoRepository movimientoRepository,
                             MovimientoLineaRepository movimientoLineaRepository,
                             ArticuloCategoriaRepository articuloCategoriaRepository,
                             StockRepository stockRepository, PriceFormulaService formulas) {
        this.movimientoRepository = movimientoRepository;
        this.movimientoLineaRepository = movimientoLineaRepository;
        this.articuloCategoriaRepository = articuloCategoriaRepository;
        this.stockRepository = stockRepository;
        this.formulas = formulas;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public InformesResponse find(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        LocalDate hastaReal = hasta == null ? LocalDate.now(URUGUAY) : hasta;
        LocalDate desdeReal = desde == null ? YearMonth.from(hastaReal).atDay(1) : desde;
        OffsetDateTime inicio = desdeReal.atStartOfDay(URUGUAY).toOffsetDateTime();
        OffsetDateTime fin = hastaReal.plusDays(1).atStartOfDay(URUGUAY).toOffsetDateTime();

        List<Movimiento> movimientos = movimientoRepository.findByFechaBetween(inicio, fin);
        Set<Long> ids = movimientos.stream().map(Movimiento::getId).collect(java.util.stream.Collectors.toSet());
        List<MovimientoLinea> lineas = movimientoLineaRepository.findAll().stream()
                .filter(linea -> ids.contains(linea.getMovimiento().getId()))
                .toList();

        Map<String, Agrupado> ventasPorCategoria = new TreeMap<>();
        Map<Long, List<ArticuloCategoria>> categoriasPorArticulo = new HashMap<>();
        for (ArticuloCategoria relacion : articuloCategoriaRepository.findAll()) {
            categoriasPorArticulo.computeIfAbsent(relacion.getArticulo().getId(), key -> new ArrayList<>())
                    .add(relacion);
        }

        for (Movimiento movimiento : movimientos) {
            if (!"venta".equals(movimiento.getTipo())) continue;
            for (MovimientoLinea linea : lineas) {
                if (!linea.getMovimiento().getId().equals(movimiento.getId())) continue;
                List<ArticuloCategoria> categorias = categoriasPorArticulo.getOrDefault(
                        linea.getArticulo().getId(), List.of());
                if (categorias.isEmpty()) {
                    sumar(ventasPorCategoria, "Sin categoría", linea, precioVenta(linea.getArticulo()));
                } else {
                    for (ArticuloCategoria relacion : categorias) {
                        sumar(ventasPorCategoria, relacion.getCategoria().getNombre(), linea,
                                precioVenta(linea.getArticulo()));
                    }
                }
            }
        }

        Map<String, Integer> stockPorCategoria = new TreeMap<>();
        for (Stock stock : stockRepository.findAll()) {
            if (stock.getArticulo() == null) continue;
            List<ArticuloCategoria> categorias = categoriasPorArticulo.getOrDefault(
                    stock.getArticulo().getId(), List.of());
            if (categorias.isEmpty()) {
                stockPorCategoria.merge("Sin categoría", stock.getCantidad(), Integer::sum);
            } else {
                for (ArticuloCategoria relacion : categorias) {
                    stockPorCategoria.merge(relacion.getCategoria().getNombre(), stock.getCantidad(), Integer::sum);
                }
            }
        }

        Map<String, Agrupado> valorizado = new LinkedHashMap<>();
        Agrupado entradas = new Agrupado();
        Agrupado salidas = new Agrupado();
        for (Movimiento movimiento : movimientos) {
            if (!"entrada".equals(movimiento.getTipo())
                    && !"venta".equals(movimiento.getTipo())
                    && !"consumo".equals(movimiento.getTipo())
                    && !"perdida".equals(movimiento.getTipo())) continue;
            for (MovimientoLinea linea : lineas) {
                if (!linea.getMovimiento().getId().equals(movimiento.getId())) continue;
                Agrupado destino = "entrada".equals(movimiento.getTipo()) ? entradas : salidas;
                destino.cantidad += linea.getCantidad();
                destino.valor = destino.valor.add(precioLinea(linea).multiply(BigDecimal.valueOf(linea.getCantidad())));
            }
        }
        valorizado.put("Entradas", entradas);
        valorizado.put("Salidas", salidas);

        List<CategoriaCantidadResponse> stockCategorias = stockPorCategoria.entrySet().stream()
                .map(entry -> new CategoriaCantidadResponse(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparing(CategoriaCantidadResponse::categoria))
                .toList();
        List<CategoriaValorResponse> ventasCategorias = ventasPorCategoria.entrySet().stream()
                .map(entry -> new CategoriaValorResponse(entry.getKey(), entry.getValue().cantidad, entry.getValue().valor))
                .sorted(Comparator.comparing(CategoriaValorResponse::categoria))
                .toList();
        List<MovimientoValorResponse> movimientosValorados = valorizado.entrySet().stream()
                .map(entry -> new MovimientoValorResponse(entry.getKey(), entry.getValue().cantidad, entry.getValue().valor))
                .toList();

        return new InformesResponse(ventasCategorias, stockCategorias, movimientosValorados);
    }

    private void sumar(Map<String, Agrupado> destinos, String categoria,
                       MovimientoLinea linea, BigDecimal fallbackPrecio) {
        Agrupado agrupado = destinos.computeIfAbsent(categoria, key -> new Agrupado());
        agrupado.cantidad += linea.getCantidad();
        agrupado.valor = agrupado.valor.add(
                (linea.getPrecioUnitario() != null ? linea.getPrecioUnitario() : fallbackPrecioOrZero(fallbackPrecio))
                        .multiply(BigDecimal.valueOf(linea.getCantidad())));
    }

    private BigDecimal precioLinea(MovimientoLinea linea) {
        if (linea.getPrecioUnitario() != null) return linea.getPrecioUnitario();
        if (linea.getArticulo().getUltimoPrecioCompra() != null
                && "entrada".equals(linea.getMovimiento().getTipo())) {
            return formulas.toPesos(linea.getArticulo(), linea.getArticulo().getUltimoPrecioCompra());
        }
        return fallbackPrecioOrZero(precioVenta(linea.getArticulo()));
    }

    // Sales saved without a price: the cash price of the article, as precioVenta is no longer filled in
    private BigDecimal precioVenta(Articulo articulo) {
        return formulas.toPesos(articulo,
                articulo.getPrecioVenta() != null ? articulo.getPrecioVenta() : articulo.getPrecioVentaEfectivo());
    }

    private BigDecimal fallbackPrecioOrZero(BigDecimal precio) {
        return precio == null ? BigDecimal.ZERO : precio;
    }

    private static class Agrupado {
        int cantidad;
        BigDecimal valor = BigDecimal.ZERO;
    }

    public record InformesResponse(
            List<CategoriaValorResponse> ventasPorCategoria,
            List<CategoriaCantidadResponse> distribucionStockPorCategoria,
            List<MovimientoValorResponse> entradasYSalidas
    ) {}

    public record CategoriaValorResponse(String categoria, int cantidad, BigDecimal valor) {}
    public record CategoriaCantidadResponse(String categoria, int cantidad) {}
    public record MovimientoValorResponse(String tipo, int cantidad, BigDecimal valor) {}
}
