package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.ArticuloProveedorRequest;
import com.cerrajeriaps.dto.response.ArticuloProveedorResponse;

import java.util.List;

public interface ArticuloProveedorService {
    ArticuloProveedorResponse add(ArticuloProveedorRequest request);
    void remove(Long articuloId, Long proveedorId);
    List<ArticuloProveedorResponse> findByArticulo(Long articuloId);
}
