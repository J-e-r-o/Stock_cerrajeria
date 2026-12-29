package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
public class ProveedorResponse {
    private Long id;
    private String nombre;
    private String contacto;
    private List<String> telefonos;
    private String email;
    private Integer plazoEntregaDias;
    private String estado;
}
