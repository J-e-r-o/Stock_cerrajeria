package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

@Data
@NoArgsConstructor
public class StockRequest {
    @NotNull
    @Positive
    private Long articuloId;
    @NotNull
    @Positive
    private Long almacenId;
    @NotNull
    @PositiveOrZero
    private Integer cantidad;
}
