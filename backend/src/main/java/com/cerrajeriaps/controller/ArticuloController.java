package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;
import com.cerrajeriaps.service.interfaces.ArticuloService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/articulos")
public class ArticuloController {
    private final ArticuloService service;

    public ArticuloController(ArticuloService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ArticuloResponse> create(@Valid @RequestBody ArticuloRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(request));
    }

    @PutMapping("/{id}")
    public ArticuloResponse update(@PathVariable Long id, @Valid @RequestBody ArticuloRequest request) {
        return service.update(id, request);
    }

    @GetMapping("/{id}")
    public ArticuloResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @GetMapping
    public List<ArticuloResponse> findAll(@RequestParam(required = false) String q,
                                          @RequestParam(required = false) Long categoriaId,
                                          @RequestParam(required = false) String marca,
                                          @RequestParam(required = false) Long almacenId) {
        if (q != null || categoriaId != null || marca != null || almacenId != null) {
            return service.search(q, categoriaId, marca, almacenId);
        }
        return service.findAll();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
