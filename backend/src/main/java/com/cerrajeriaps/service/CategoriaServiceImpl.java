package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.CategoriaRequest;
import com.cerrajeriaps.dto.response.CategoriaResponse;
import com.cerrajeriaps.entity.Categoria;
import com.cerrajeriaps.mapper.CategoriaMapper;
import com.cerrajeriaps.repository.CategoriaRepository;
import com.cerrajeriaps.service.interfaces.CategoriaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class CategoriaServiceImpl implements CategoriaService {
    private final CategoriaRepository repository;
    private final CategoriaMapper mapper;

    public CategoriaServiceImpl(CategoriaRepository repository, CategoriaMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public CategoriaResponse create(CategoriaRequest request) {
        if (repository.findByCodigo(request.getCodigo()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una categoría con ese código");
        }
        Categoria entity = mapper.toEntity(request);
        if (request.getCategoriaPadreId() != null) {
            entity.setCategoriaPadre(findEntity(request.getCategoriaPadreId()));
        }
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public CategoriaResponse update(Long id, CategoriaRequest request) {
        Categoria entity = findEntity(id);
        if (request.getCodigo() != null) entity.setCodigo(request.getCodigo());
        if (request.getNombre() != null) entity.setNombre(request.getNombre());
        if (request.getDescripcion() != null) entity.setDescripcion(request.getDescripcion());
        if (request.getColor() != null) entity.setColor(request.getColor());
        if (request.getCategoriaPadreId() != null) {
            Categoria padre = findEntity(request.getCategoriaPadreId());
            if (padre.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Una categoría no puede ser su propio padre");
            }
            entity.setCategoriaPadre(padre);
        }
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public CategoriaResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    public List<CategoriaResponse> findAll() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    public void delete(Long id) {
        repository.delete(findEntity(id));
    }

    private Categoria findEntity(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Categoría no encontrada"));
    }
}
