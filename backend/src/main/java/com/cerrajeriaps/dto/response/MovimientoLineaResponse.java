package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
public class MovimientoLineaResponse {
    private Long id;
    private Long movimientoId;
    private Long articuloId;
    private Long proveedorId;
    private Integer cantidad;
    private BigDecimal precioUnitario;
    private BigDecimal precioDolares;
}
