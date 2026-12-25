package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
public class StockMensualRequest {
    @NotNull
    private LocalDate periodo;
    @NotNull
    @Positive
    private Long articuloId;
    @NotNull
    @Positive
    private Long almacenId;
    @NotNull
    @PositiveOrZero
    private Integer cantidad;
    @NotNull
    @PositiveOrZero
    private BigDecimal valor;
}
