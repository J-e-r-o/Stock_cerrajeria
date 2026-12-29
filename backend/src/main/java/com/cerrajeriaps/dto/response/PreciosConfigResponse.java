package com.cerrajeriaps.dto.response;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@AllArgsConstructor
public class PreciosConfigResponse {
    private String formulaTarjeta;
    private String formulaEfectivo;
    /** What the BROU sells the dollar for. null until it answers for the first time */
    private BigDecimal cotizacionDolar;
    private OffsetDateTime cotizacionActualizada;
}
