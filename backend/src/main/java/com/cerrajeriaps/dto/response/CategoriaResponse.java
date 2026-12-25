package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class CategoriaResponse {
    private Long id;
    private String codigo;
    private String nombre;
    private Long categoriaPadreId;
    private String descripcion;
    private String color;
}
