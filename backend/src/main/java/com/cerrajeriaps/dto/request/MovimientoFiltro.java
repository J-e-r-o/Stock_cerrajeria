package com.cerrajeriaps.dto.request;

import jakarta.validation.constraints.Min;
import lombok.Data;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.OffsetDateTime;
import java.util.List;

/** Query of the list of movements. Null: that field does not filter. */
@Data
public class MovimientoFiltro {
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    private OffsetDateTime desde;
    /** Not included. */
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    private OffsetDateTime hasta;
    private String tipo;
    private String formaPago;
    private String canal;
    /** Email, or the name if there is none. */
    private String usuario;
    /** Any of them. */
    private List<Long> articulo;
    private Long almacen;
    private Long cliente;
    private Long proveedor;
    @Min(0)
    private int pagina;
}
