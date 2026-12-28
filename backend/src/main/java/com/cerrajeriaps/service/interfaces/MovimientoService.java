package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoResponse;

import java.util.List;

public interface MovimientoService {
    MovimientoResponse create(MovimientoRequest request, String userEmail);
    MovimientoResponse findById(Long id);
    List<MovimientoResponse> findAll();
}
