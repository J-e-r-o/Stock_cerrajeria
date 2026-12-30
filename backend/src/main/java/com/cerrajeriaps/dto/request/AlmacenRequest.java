package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
@NoArgsConstructor
public class AlmacenRequest {
    /** Optional: the screens do not ask for it */
    @Size(min = 1, max = 255)
    private String codigo;
    @NotBlank
    @Size(max = 255)
    private String nombre;
    private String descripcion;
    @NotBlank
    @Size(max = 50)
    private String estado;
}
