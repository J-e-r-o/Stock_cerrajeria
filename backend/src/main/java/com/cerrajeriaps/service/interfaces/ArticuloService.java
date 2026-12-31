package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;

import java.util.List;
import java.util.Optional;

public interface ArticuloService {
    ArticuloResponse create(ArticuloRequest request);
    ArticuloResponse update(Long id, ArticuloRequest request);
    ArticuloResponse findById(Long id);
    List<ArticuloResponse> findAll();
    List<ArticuloResponse> search(String q, Long categoriaId, String marca, Long almacenId);
    /** The article if it had to be archived instead, because the history uses it */
    Optional<ArticuloResponse> delete(Long id);
}
