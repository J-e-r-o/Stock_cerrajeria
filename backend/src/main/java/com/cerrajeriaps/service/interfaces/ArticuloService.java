package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;

import java.util.List;

public interface ArticuloService {
    ArticuloResponse create(ArticuloRequest request);
    ArticuloResponse update(Long id, ArticuloRequest request);
    ArticuloResponse findById(Long id);
    List<ArticuloResponse> findAll();
    List<ArticuloResponse> search(String q, Long categoriaId, String marca, Long almacenId);
    void delete(Long id);
}
