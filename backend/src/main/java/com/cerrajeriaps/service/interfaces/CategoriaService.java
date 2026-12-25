package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.CategoriaRequest;
import com.cerrajeriaps.dto.response.CategoriaResponse;

import java.util.List;

public interface CategoriaService {
    CategoriaResponse create(CategoriaRequest request);
    CategoriaResponse update(Long id, CategoriaRequest request);
    CategoriaResponse findById(Long id);
    List<CategoriaResponse> findAll();
    void delete(Long id);
}
