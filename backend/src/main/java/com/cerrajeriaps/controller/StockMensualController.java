package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.ProgramacionCierre;
import com.cerrajeriaps.dto.response.CierreResponse;
import com.cerrajeriaps.entity.StockMensual;
import com.cerrajeriaps.repository.StockMensualRepository;
import com.cerrajeriaps.service.CierreMensualService;
import jakarta.validation.Valid;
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
    private final CierreMensualService cierreMensualService;

    public StockMensualController(StockMensualRepository stockMensualRepository,
                                  CierreMensualService cierreMensualService) {
        this.stockMensualRepository = stockMensualRepository;
        this.cierreMensualService = cierreMensualService;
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

    /** Months that have a closing, the latest first. */
    @GetMapping("/cierres")
    public List<CierreResponse> findCierres() {
        return stockMensualRepository.findCierres();
    }

    @GetMapping("/programacion")
    public ProgramacionCierre programacion() {
        return cierreMensualService.programacion();
    }

    @PutMapping("/programacion")
    @PreAuthorize("hasAuthority('USER')")
    public ProgramacionCierre programar(@Valid @RequestBody ProgramacionCierre programacion) {
        cierreMensualService.programar(programacion);
        return programacion;
    }

    @PostMapping("/cierre")
    @Transactional
    @PreAuthorize("hasAuthority('USER')")
    public List<InventarioFisicoResponse> cerrar(@RequestParam LocalDate periodo,
                                                 @RequestParam(defaultValue = "false") boolean sobrescribir) {
        LocalDate normalized = normalize(periodo);
        // It saves today's stock: on another month it would replace the real numbers
        if (!YearMonth.from(periodo).equals(YearMonth.now(CierreMensualService.URUGUAY))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Solo se puede cerrar el mes actual");
        }
        YearMonth mes = YearMonth.from(periodo);
        if (cierreMensualService.existe(mes) && !sobrescribir) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ya existe un cierre para este período");
        }
        cierreMensualService.cerrar(mes);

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
