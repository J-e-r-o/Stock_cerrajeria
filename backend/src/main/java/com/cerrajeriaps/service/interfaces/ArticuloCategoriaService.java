package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.ArticuloCategoriaRequest;
import com.cerrajeriaps.dto.response.ArticuloCategoriaResponse;

import java.util.List;

public interface ArticuloCategoriaService {
    ArticuloCategoriaResponse add(ArticuloCategoriaRequest request);
    void remove(Long articuloId, Long categoriaId);
    List<ArticuloCategoriaResponse> findByArticulo(Long articuloId);
}
