package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.MovimientoFiltro;
import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoPaginaResponse;
import com.cerrajeriaps.dto.response.MovimientoResponse;
import com.cerrajeriaps.dto.response.MovimientoUsuarioResponse;

import java.util.List;

public interface MovimientoService {
    MovimientoResponse create(MovimientoRequest request, String userEmail);
    MovimientoResponse findById(Long id);
    /** One page, the newest first. */
    MovimientoPaginaResponse findPage(MovimientoFiltro filtro);
    List<MovimientoUsuarioResponse> findUsuarios();
}
