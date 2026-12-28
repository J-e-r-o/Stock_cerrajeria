package com.cerrajeriaps.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PreciosConfigRequest {
    @NotBlank
    private String formulaTarjeta;
    @NotBlank
    private String formulaEfectivo;
}
