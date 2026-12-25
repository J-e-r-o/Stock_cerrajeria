package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.AlmacenRequest;
import com.cerrajeriaps.dto.response.AlmacenResponse;
import com.cerrajeriaps.service.interfaces.AlmacenService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/almacenes")
public class AlmacenController {
    private final AlmacenService service;

    public AlmacenController(AlmacenService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<AlmacenResponse> create(@Valid @RequestBody AlmacenRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @PutMapping("/{id}")
    public AlmacenResponse update(@PathVariable Long id, @Valid @RequestBody AlmacenRequest request) {
        return service.update(id, request);
    }

    @GetMapping("/{id}")
    public AlmacenResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @GetMapping
    public List<AlmacenResponse> findAll() {
        return service.findAll();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
