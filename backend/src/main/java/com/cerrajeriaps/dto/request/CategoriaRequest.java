package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
@NoArgsConstructor
public class CategoriaRequest {
    @NotBlank
    @Size(max = 255)
    private String codigo;
    @NotBlank
    @Size(max = 255)
    private String nombre;
    private Long categoriaPadreId;
    private String descripcion;
}
