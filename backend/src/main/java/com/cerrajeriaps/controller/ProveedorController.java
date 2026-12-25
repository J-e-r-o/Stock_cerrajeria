package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.ProveedorRequest;
import com.cerrajeriaps.dto.response.ProveedorResponse;
import com.cerrajeriaps.service.interfaces.ProveedorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/proveedores")
public class ProveedorController {
    private final ProveedorService service;

    public ProveedorController(ProveedorService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ProveedorResponse> create(@Valid @RequestBody ProveedorRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @PutMapping("/{id}")
    public ProveedorResponse update(@PathVariable Long id, @Valid @RequestBody ProveedorRequest request) {
        return service.update(id, request);
    }

    @GetMapping("/{id}")
    public ProveedorResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @GetMapping
    public List<ProveedorResponse> findAll() {
        return service.findAll();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
