package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;

@Data
@NoArgsConstructor
public class ProveedorRequest {
    @NotBlank
    @Size(max = 255)
    private String nombre;
    private String contacto;
    private List<@NotNull @Pattern(regexp = "\\+[1-9]\\d{6,14}") String> telefonos;
    @Email
    private String email;
    @NotNull
    @Positive
    private Integer plazoEntregaDias;
    @NotBlank
    @Size(max = 50)
    private String estado;
}
