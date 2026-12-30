package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.AlmacenRequest;
import com.cerrajeriaps.dto.response.AlmacenResponse;
import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.mapper.AlmacenMapper;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.service.interfaces.AlmacenService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class AlmacenServiceImpl implements AlmacenService {
    private final AlmacenRepository repository;
    private final AlmacenMapper mapper;

    public AlmacenServiceImpl(AlmacenRepository repository, AlmacenMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public AlmacenResponse create(AlmacenRequest request) {
        if (request.getCodigo() != null && repository.findByCodigo(request.getCodigo()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe un almacén con ese código");
        }
        return mapper.toResponse(repository.save(mapper.toEntity(request)));
    }

    @Override
    public AlmacenResponse update(Long id, AlmacenRequest request) {
        Almacen entity = findEntity(id);
        if (request.getCodigo() != null) entity.setCodigo(request.getCodigo());
        if (request.getNombre() != null) entity.setNombre(request.getNombre());
        if (request.getDescripcion() != null) entity.setDescripcion(request.getDescripcion());
        if (request.getEstado() != null) entity.setEstado(request.getEstado());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public AlmacenResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    public List<AlmacenResponse> findAll() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    public void delete(Long id) {
        repository.delete(findEntity(id));
    }

    private Almacen findEntity(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Almacén no encontrado"));
    }
}
