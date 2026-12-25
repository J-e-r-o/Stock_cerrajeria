package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ArticuloCategoriaRequest;
import com.cerrajeriaps.dto.response.ArticuloCategoriaResponse;
import com.cerrajeriaps.entity.*;
import com.cerrajeriaps.repository.ArticuloCategoriaRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.CategoriaRepository;
import com.cerrajeriaps.service.interfaces.ArticuloCategoriaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class ArticuloCategoriaServiceImpl implements ArticuloCategoriaService {
    private final ArticuloCategoriaRepository repository;
    private final ArticuloRepository articuloRepository;
    private final CategoriaRepository categoriaRepository;

    public ArticuloCategoriaServiceImpl(ArticuloCategoriaRepository repository,
                                        ArticuloRepository articuloRepository,
                                        CategoriaRepository categoriaRepository) {
        this.repository = repository;
        this.articuloRepository = articuloRepository;
        this.categoriaRepository = categoriaRepository;
    }

    @Override
    public ArticuloCategoriaResponse add(ArticuloCategoriaRequest request) {
        Articulo articulo = articuloRepository.findById(request.getArticuloId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Artículo no encontrado"));
        Categoria categoria = categoriaRepository.findById(request.getCategoriaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Categoría no encontrada"));
        ArticuloCategoria entity = new ArticuloCategoria();
        entity.setId(new ArticuloCategoriaId(articulo.getId(), categoria.getId()));
        entity.setArticulo(articulo);
        entity.setCategoria(categoria);
        return toResponse(repository.save(entity));
    }

    @Override
    public void remove(Long articuloId, Long categoriaId) {
        repository.deleteById(new ArticuloCategoriaId(articuloId, categoriaId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ArticuloCategoriaResponse> findByArticulo(Long articuloId) {
        return repository.findByArticulo_Id(articuloId).stream().map(this::toResponse).toList();
    }

    private ArticuloCategoriaResponse toResponse(ArticuloCategoria entity) {
        ArticuloCategoriaResponse response = new ArticuloCategoriaResponse();
        response.setArticuloId(entity.getArticulo().getId());
        response.setCategoriaId(entity.getCategoria().getId());
        return response;
    }
}
