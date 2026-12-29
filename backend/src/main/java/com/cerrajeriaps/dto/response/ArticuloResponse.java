package com.cerrajeriaps.dto.response;

import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
public class ArticuloResponse {
    private Long id;
    private String sku;
    private String nombre;
    private String marca;
    private String descripcion;
    private String imagenUrl;
    private BigDecimal precioVenta;
    private BigDecimal precioVentaTarjeta;
    private BigDecimal precioVentaEfectivo;
    private BigDecimal ultimoPrecioCompra;
    private String moneda;
    private Integer stockMinimo;
    private String estado;
}
