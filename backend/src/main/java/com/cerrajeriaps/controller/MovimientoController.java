package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoResponse;
import com.cerrajeriaps.service.interfaces.MovimientoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/movimientos")
public class MovimientoController {
    private final MovimientoService service;

    public MovimientoController(MovimientoService service) {
        this.service = service;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('USER')")
    public ResponseEntity<MovimientoResponse> create(@Valid @RequestBody MovimientoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @GetMapping("/{id}")
    public MovimientoResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @GetMapping
    public List<MovimientoResponse> findAll() {
        return service.findAll();
    }
}
