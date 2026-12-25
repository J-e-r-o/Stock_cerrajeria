package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
@NoArgsConstructor
public class ClienteRequest {
    @NotBlank
    @Size(max = 255)
    private String nombre;
    @Email
    private String email;
    @NotBlank
    @Size(max = 50)
    private String estado;
}
