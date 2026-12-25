package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.List;

@Data
@NoArgsConstructor
public class MovimientoResponse {
    private Long id;
    private OffsetDateTime fecha;
    private String tipo;
    private Long almacenOrigenId;
    private Long almacenDestinoId;
    private Long clienteId;
    private String canal;
    private String nroOrden;
    private String descripcion;
    private List<MovimientoLineaResponse> lineas;
    private String advertencia;
}
