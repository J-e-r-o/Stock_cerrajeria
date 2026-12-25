package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class StockResponse {
    private Long articuloId;
    private Long almacenId;
    private Integer cantidad;
}
