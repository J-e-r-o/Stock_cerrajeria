package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ProveedorRequest;
import com.cerrajeriaps.dto.response.ProveedorResponse;
import com.cerrajeriaps.entity.Proveedor;
import com.cerrajeriaps.mapper.ProveedorMapper;
import com.cerrajeriaps.repository.ProveedorRepository;
import com.cerrajeriaps.service.interfaces.ProveedorService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class ProveedorServiceImpl implements ProveedorService {
    private final ProveedorRepository repository;
    private final ProveedorMapper mapper;

    public ProveedorServiceImpl(ProveedorRepository repository, ProveedorMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public ProveedorResponse create(ProveedorRequest request) {
        return mapper.toResponse(repository.save(mapper.toEntity(request)));
    }

    @Override
    public ProveedorResponse update(Long id, ProveedorRequest request) {
        Proveedor entity = findEntity(id);
        if (request.getNombre() != null) entity.setNombre(request.getNombre());
        if (request.getContacto() != null) entity.setContacto(request.getContacto());
        if (request.getTelefonos() != null) entity.setTelefonos(request.getTelefonos());
        if (request.getEmail() != null) entity.setEmail(request.getEmail());
        if (request.getPlazoEntregaDias() != null) entity.setPlazoEntregaDias(request.getPlazoEntregaDias());
        if (request.getEstado() != null) entity.setEstado(request.getEstado());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public ProveedorResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    public List<ProveedorResponse> findAll() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    public void delete(Long id) {
        repository.delete(findEntity(id));
    }

    private Proveedor findEntity(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proveedor no encontrado"));
    }
}
