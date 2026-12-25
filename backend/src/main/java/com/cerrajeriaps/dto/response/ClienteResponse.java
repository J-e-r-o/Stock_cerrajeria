package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class ClienteResponse {
    private Long id;
    private String nombre;
    private String email;
    private String estado;
}
