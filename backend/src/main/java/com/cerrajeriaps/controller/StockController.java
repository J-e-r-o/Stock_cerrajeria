package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.response.StockResponse;
import com.cerrajeriaps.service.interfaces.StockService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/stock")
public class StockController {
    private final StockService service;

    public StockController(StockService service) {
        this.service = service;
    }

    @GetMapping
    public List<StockResponse> findAll(
            @RequestParam(required = false) Long articuloId,
            @RequestParam(required = false) Long almacenId) {
        if (articuloId != null) return service.findByArticulo(articuloId);
        if (almacenId != null) return service.findByAlmacen(almacenId);
        return service.findAll();
    }
}
