package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
public class ClienteResponse {
    private Long id;
    private String nombre;
    private String email;
    private List<String> telefonos;
    private String estado;
}
