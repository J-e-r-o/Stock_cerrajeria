package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
public class StockMensualResponse {
    private LocalDate periodo;
    private Long articuloId;
    private Long almacenId;
    private Integer cantidad;
    private BigDecimal valor;
}
