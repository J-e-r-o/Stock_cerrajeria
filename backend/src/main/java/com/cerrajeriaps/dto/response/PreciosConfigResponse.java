package com.cerrajeriaps.dto.response;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class PreciosConfigResponse {
    private String formulaTarjeta;
    private String formulaEfectivo;
}
