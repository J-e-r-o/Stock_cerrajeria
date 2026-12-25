package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.ArticuloCategoriaRequest;
import com.cerrajeriaps.dto.response.ArticuloCategoriaResponse;
import com.cerrajeriaps.service.interfaces.ArticuloCategoriaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/articulos/{articuloId}/categorias")
public class ArticuloCategoriaController {
    private final ArticuloCategoriaService service;

    public ArticuloCategoriaController(ArticuloCategoriaService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ArticuloCategoriaResponse> add(@PathVariable Long articuloId,
                                                          @Valid @RequestBody ArticuloCategoriaRequest request) {
        request.setArticuloId(articuloId);
        return ResponseEntity.status(HttpStatus.CREATED).body(service.add(request));
    }

    @GetMapping
    public List<ArticuloCategoriaResponse> findByArticulo(@PathVariable Long articuloId) {
        return service.findByArticulo(articuloId);
    }

    @DeleteMapping("/{categoriaId}")
    public ResponseEntity<Void> remove(@PathVariable Long articuloId, @PathVariable Long categoriaId) {
        service.remove(articuloId, categoriaId);
        return ResponseEntity.noContent().build();
    }
}
