package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ArticuloProveedorRequest;
import com.cerrajeriaps.dto.response.ArticuloProveedorResponse;
import com.cerrajeriaps.entity.*;
import com.cerrajeriaps.repository.ArticuloProveedorRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.ProveedorRepository;
import com.cerrajeriaps.service.interfaces.ArticuloProveedorService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional
public class ArticuloProveedorServiceImpl implements ArticuloProveedorService {
    private final ArticuloProveedorRepository repository;
    private final ArticuloRepository articuloRepository;
    private final ProveedorRepository proveedorRepository;

    public ArticuloProveedorServiceImpl(ArticuloProveedorRepository repository,
                                        ArticuloRepository articuloRepository,
                                        ProveedorRepository proveedorRepository) {
        this.repository = repository;
        this.articuloRepository = articuloRepository;
        this.proveedorRepository = proveedorRepository;
    }

    @Override
    public ArticuloProveedorResponse add(ArticuloProveedorRequest request) {
        Articulo articulo = articuloRepository.findById(request.getArticuloId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Artículo no encontrado"));
        Proveedor proveedor = proveedorRepository.findById(request.getProveedorId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proveedor no encontrado"));
        ArticuloProveedor entity = new ArticuloProveedor();
        entity.setId(new ArticuloProveedorId(articulo.getId(), proveedor.getId()));
        entity.setArticulo(articulo);
        entity.setProveedor(proveedor);
        entity.setPrecioCompra(request.getPrecioCompra());
        return toResponse(repository.save(entity));
    }

    @Override
    public void remove(Long articuloId, Long proveedorId) {
        repository.deleteById(new ArticuloProveedorId(articuloId, proveedorId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<ArticuloProveedorResponse> findByArticulo(Long articuloId) {
        return repository.findByArticulo_Id(articuloId).stream().map(this::toResponse).toList();
    }

    private ArticuloProveedorResponse toResponse(ArticuloProveedor entity) {
        ArticuloProveedorResponse response = new ArticuloProveedorResponse();
        response.setArticuloId(entity.getArticulo().getId());
        response.setProveedorId(entity.getProveedor().getId());
        response.setPrecioCompra(entity.getPrecioCompra());
        return response;
    }
}
