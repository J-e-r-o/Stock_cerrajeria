package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
public class ArticuloRequest {
    @NotBlank
    @Size(max = 255)
    private String sku;
    @NotBlank
    @Size(max = 255)
    private String nombre;
    @Size(max = 255)
    private String marca;
    private String descripcion;
    @Size(max = 2048)
    @Pattern(regexp = "(?i)|https?://\\S+|/api/v1/imagenes/[0-9a-f-]{36}", message = "debe empezar con http:// o https://")
    private String imagenUrl;
    @PositiveOrZero
    private BigDecimal precioVenta;
    @PositiveOrZero
    private BigDecimal precioVentaTarjeta;
    @PositiveOrZero
    private BigDecimal precioVentaEfectivo;
    @PositiveOrZero
    private BigDecimal ultimoPrecioCompra;
    @Pattern(regexp = "pesos|dolares")
    private String moneda;
    @NotNull
    @PositiveOrZero
    private Integer stockMinimo;
    @NotBlank
    @Size(max = 50)
    private String estado;
    private Long almacenInicialId;
    private Integer stockInicial;
    private List<Long> proveedorIds;
    private List<Long> categoriaIds;
}
