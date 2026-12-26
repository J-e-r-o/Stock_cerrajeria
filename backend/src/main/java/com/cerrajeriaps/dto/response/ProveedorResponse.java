package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class ProveedorResponse {
    private Long id;
    private String nombre;
    private String contacto;
    private String email;
    private Integer plazoEntregaDias;
    private String estado;
}
