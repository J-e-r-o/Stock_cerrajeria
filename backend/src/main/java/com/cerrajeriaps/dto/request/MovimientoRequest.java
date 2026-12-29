package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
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
    private String formaPago;
    private String nroOrden;
    private String descripcion;
    /** Pesos per dollar. With it, the prices of the lines are in dollars. Only for entradas. */
    @Positive
    @Digits(integer = 6, fraction = 4)
    private BigDecimal cotizacionDolar;
    @NotEmpty
    @Valid
    private List<MovimientoLineaRequest> lineas;
}
