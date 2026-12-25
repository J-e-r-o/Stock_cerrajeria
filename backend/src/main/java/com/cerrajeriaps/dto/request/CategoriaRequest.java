package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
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
    @Pattern(regexp = "^#[0-9A-Fa-f]{6}$")
    private String color;
}
