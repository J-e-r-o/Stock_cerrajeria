package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class AlmacenResponse {
    private Long id;
    private String codigo;
    private String nombre;
    private String descripcion;
    private String estado;
}
