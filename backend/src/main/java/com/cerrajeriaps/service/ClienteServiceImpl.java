package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ClienteRequest;
import com.cerrajeriaps.dto.response.ClienteResponse;
import com.cerrajeriaps.entity.Cliente;
import com.cerrajeriaps.mapper.ClienteMapper;
import com.cerrajeriaps.repository.ClienteRepository;
import com.cerrajeriaps.service.interfaces.ClienteService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class ClienteServiceImpl implements ClienteService {
    private final ClienteRepository repository;
    private final ClienteMapper mapper;

    public ClienteServiceImpl(ClienteRepository repository, ClienteMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    public ClienteResponse create(ClienteRequest request) {
        return mapper.toResponse(repository.save(mapper.toEntity(request)));
    }

    @Override
    public ClienteResponse update(Long id, ClienteRequest request) {
        Cliente entity = findEntity(id);
        if (request.getNombre() != null) entity.setNombre(request.getNombre());
        if (request.getEmail() != null) entity.setEmail(request.getEmail());
        if (request.getTelefonos() != null) entity.setTelefonos(request.getTelefonos());
        if (request.getEstado() != null) entity.setEstado(request.getEstado());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public ClienteResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    public List<ClienteResponse> findAll() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    public void delete(Long id) {
        repository.delete(findEntity(id));
    }

    private Cliente findEntity(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cliente no encontrado"));
    }
}
