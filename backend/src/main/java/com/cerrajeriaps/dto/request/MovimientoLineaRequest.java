package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
public class MovimientoLineaRequest {
    @NotNull
    @Positive
    private Long articuloId;
    private Long proveedorId;
    // 0 only in an ajuste (nothing left): MovimientoServiceImpl checks it
    @NotNull
    @PositiveOrZero
    private Integer cantidad;
    @PositiveOrZero
    private BigDecimal precioUnitario;
}
