package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.ProveedorRequest;
import com.cerrajeriaps.dto.response.ProveedorResponse;

import java.util.List;

public interface ProveedorService {
    ProveedorResponse create(ProveedorRequest request);
    ProveedorResponse update(Long id, ProveedorRequest request);
    ProveedorResponse findById(Long id);
    List<ProveedorResponse> findAll();
    void delete(Long id);
}
