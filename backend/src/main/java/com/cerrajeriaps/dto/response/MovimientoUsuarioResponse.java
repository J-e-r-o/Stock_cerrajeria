package com.cerrajeriaps.dto.response;

/** Someone who registered movements, maybe deleted since. usuario is the email, or the name if there is none. */
public record MovimientoUsuarioResponse(String usuario, String nombre) {
}
