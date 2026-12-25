package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.ArticuloProveedorRequest;
import com.cerrajeriaps.dto.response.ArticuloProveedorResponse;
import com.cerrajeriaps.service.interfaces.ArticuloProveedorService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/articulos/{articuloId}/proveedores")
public class ArticuloProveedorController {
    private final ArticuloProveedorService service;

    public ArticuloProveedorController(ArticuloProveedorService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ArticuloProveedorResponse> add(@PathVariable Long articuloId,
                                                          @Valid @RequestBody ArticuloProveedorRequest request) {
        request.setArticuloId(articuloId);
        return ResponseEntity.status(HttpStatus.CREATED).body(service.add(request));
    }

    @GetMapping
    public List<ArticuloProveedorResponse> findByArticulo(@PathVariable Long articuloId) {
        return service.findByArticulo(articuloId);
    }

    @DeleteMapping("/{proveedorId}")
    public ResponseEntity<Void> remove(@PathVariable Long articuloId, @PathVariable Long proveedorId) {
        service.remove(articuloId, proveedorId);
        return ResponseEntity.noContent().build();
    }
}
