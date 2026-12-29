package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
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
    private String formaPago;
    private String nroOrden;
    private String descripcion;
    private BigDecimal cotizacionDolar;
    private String usuarioNombre;
    private String usuarioEmail;
    private List<MovimientoLineaResponse> lineas;
    private String advertencia;
}
