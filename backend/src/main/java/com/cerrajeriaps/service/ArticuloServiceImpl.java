package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.mapper.ArticuloMapper;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.service.interfaces.ArticuloService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class ArticuloServiceImpl implements ArticuloService {
    private final ArticuloRepository repository;
    private final ArticuloMapper mapper;

    public ArticuloServiceImpl(ArticuloRepository repository, ArticuloMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public ArticuloResponse create(ArticuloRequest request) {
        if (repository.existsBySku(request.getSku())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe un artículo con ese SKU");
        }
        Articulo entity = mapper.toEntity(request);
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public ArticuloResponse update(Long id, ArticuloRequest request) {
        Articulo entity = findEntity(id);
        if (request.getSku() != null) entity.setSku(request.getSku());
        if (request.getNombre() != null) entity.setNombre(request.getNombre());
        if (request.getMarca() != null) entity.setMarca(request.getMarca());
        if (request.getColor() != null) entity.setColor(request.getColor());
        if (request.getDescripcion() != null) entity.setDescripcion(request.getDescripcion());
        if (request.getImagenUrl() != null) entity.setImagenUrl(request.getImagenUrl());
        if (request.getPrecioVenta() != null) entity.setPrecioVenta(request.getPrecioVenta());
        if (request.getUltimoPrecioCompra() != null) entity.setUltimoPrecioCompra(request.getUltimoPrecioCompra());
        if (request.getStockMinimo() != null) entity.setStockMinimo(request.getStockMinimo());
        if (request.getEstado() != null) entity.setEstado(request.getEstado());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public ArticuloResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    public List<ArticuloResponse> findAll() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    public List<ArticuloResponse> search(String q, Long categoriaId) {
        String normalized = q == null || q.trim().isEmpty() ? null : q.trim();
        return repository.search(normalized, categoriaId).stream().map(mapper::toResponse).toList();
    }

    @Override
    public void delete(Long id) {
        repository.delete(findEntity(id));
    }

    private Articulo findEntity(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Artículo no encontrado"));
    }
}
