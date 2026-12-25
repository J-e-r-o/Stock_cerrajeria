package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.OffsetDateTime;
import java.util.List;

@Data
@NoArgsConstructor
public class MovimientoRequest {
    private OffsetDateTime fecha;
    @NotBlank
    @Size(max = 50)
    private String tipo;
    private Long almacenOrigenId;
    private Long almacenDestinoId;
    private Long clienteId;
    private String canal;
    private String nroOrden;
    private String descripcion;
    @NotEmpty
    @Valid
    private List<MovimientoLineaRequest> lineas;
}
