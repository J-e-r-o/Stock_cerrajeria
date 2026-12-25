package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
public class ArticuloProveedorResponse {
    private Long articuloId;
    private Long proveedorId;
    private BigDecimal precioCompra;
}
