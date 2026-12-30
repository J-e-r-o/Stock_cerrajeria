package com.cerrajeriaps.dto.response;

import java.util.List;

/** total counts the ones of every page. */
public record MovimientoPaginaResponse(List<MovimientoResponse> movimientos, long total) {
}
