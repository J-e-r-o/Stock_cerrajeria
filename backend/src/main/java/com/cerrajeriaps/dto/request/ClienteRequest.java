package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

@Data
@NoArgsConstructor
public class ClienteRequest {
    @NotBlank
    @Size(max = 255)
    private String nombre;
    @Email
    private String email;
    private List<@NotNull @Pattern(regexp = "\\+[1-9]\\d{6,14}") String> telefonos;
    @NotBlank
    @Size(max = 50)
    private String estado;
}
