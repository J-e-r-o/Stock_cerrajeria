package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
public class ArticuloProveedorRequest {
    @NotNull
    @Positive
    private Long articuloId;
    @NotNull
    @Positive
    private Long proveedorId;
    @PositiveOrZero
    private BigDecimal precioCompra;
}
