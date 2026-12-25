package com.cerrajeriaps.controller;

import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.entity.StockMensual;
import com.cerrajeriaps.entity.StockMensualId;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.StockMensualRepository;
import com.cerrajeriaps.repository.StockRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@RestController
@RequestMapping("/api/v1/stock-mensual")
public class StockMensualController {
    private final StockMensualRepository stockMensualRepository;
    private final StockRepository stockRepository;
    private final ArticuloRepository articuloRepository;
    private final AlmacenRepository almacenRepository;

    public StockMensualController(StockMensualRepository stockMensualRepository,
                                  StockRepository stockRepository,
                                  ArticuloRepository articuloRepository,
                                  AlmacenRepository almacenRepository) {
        this.stockMensualRepository = stockMensualRepository;
        this.stockRepository = stockRepository;
        this.articuloRepository = articuloRepository;
        this.almacenRepository = almacenRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<InventarioFisicoResponse> find(@RequestParam LocalDate periodo,
                                                @RequestParam(required = false) Long almacenId) {
        LocalDate normalized = normalize(periodo);
        List<StockMensual> stockMensual = almacenId == null
                ? stockMensualRepository.findById_Periodo(normalized)
                : stockMensualRepository.findById_PeriodoAndId_AlmacenId(normalized, almacenId);

        return stockMensual.stream()
                .sorted(Comparator.comparing((StockMensual item) -> item.getArticulo().getSku())
                        .thenComparing(item -> item.getAlmacen().getNombre()))
                .map(item -> new InventarioFisicoResponse(
                        item.getId().getPeriodo(),
                        item.getArticulo().getId(),
                        item.getArticulo().getSku(),
                        item.getArticulo().getNombre(),
                        item.getAlmacen().getId(),
                        item.getAlmacen().getNombre(),
                        item.getCantidad(),
                        item.getValor()))
                .toList();
    }

    @PostMapping("/cierre")
    @Transactional
    @PreAuthorize("hasAuthority('USER')")
    public List<InventarioFisicoResponse> cerrar(@RequestParam LocalDate periodo,
                                                 @RequestParam(defaultValue = "false") boolean sobrescribir) {
        LocalDate normalized = normalize(periodo);
        boolean existeCierre = !stockMensualRepository.findById_Periodo(normalized).isEmpty();
        if (existeCierre && !sobrescribir) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ya existe un cierre para este período");
        }
        List<Stock> stockActual = stockRepository.findAll();
        Map<String, Integer> cantidades = new HashMap<>();
        for (Stock stock : stockActual) {
            cantidades.put(stock.getId().getArticuloId() + ":" + stock.getId().getAlmacenId(),
                    stock.getCantidad());
        }

        List<StockMensual> existentes = stockMensualRepository.findById_Periodo(normalized);
        Map<String, StockMensual> porClave = new HashMap<>();
        for (StockMensual item : existentes) {
            porClave.put(item.getId().getArticuloId() + ":" + item.getId().getAlmacenId(), item);
        }

        List<StockMensual> snapshots = new ArrayList<>();
        for (var articulo : articuloRepository.findAll()) {
            for (var almacen : almacenRepository.findAll()) {
                String clave = articulo.getId() + ":" + almacen.getId();
                int cantidad = cantidades.getOrDefault(clave, 0);
                BigDecimal valor = articulo.getUltimoPrecioCompra() == null
                        ? BigDecimal.ZERO
                        : articulo.getUltimoPrecioCompra().multiply(BigDecimal.valueOf(cantidad));

                StockMensual item = porClave.getOrDefault(clave, new StockMensual());
                item.setId(new StockMensualId(normalized, articulo.getId(), almacen.getId()));
                item.setArticulo(articulo);
                item.setAlmacen(almacen);
                item.setCantidad(cantidad);
                item.setValor(valor);
                snapshots.add(item);
            }
        }
        stockMensualRepository.saveAll(snapshots);

        return find(normalized, null);
    }

    private LocalDate normalize(LocalDate periodo) {
        return YearMonth.from(periodo).atDay(1);
    }

    public record InventarioFisicoResponse(
            LocalDate periodo,
            Long articuloId,
            String sku,
            String articulo,
            Long almacenId,
            String almacen,
            Integer cantidad,
            BigDecimal valor
    ) {}
}
