package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;

@Entity
@Table(name = "articulo")
@Getter
@Setter
@NoArgsConstructor
@Check(constraints = "(precio_venta IS NULL OR precio_venta >= 0) AND "
        + "(ultimo_precio_compra IS NULL OR ultimo_precio_compra >= 0) "
        + "AND (precio_venta_tarjeta IS NULL OR precio_venta_tarjeta >= 0) "
        + "AND (precio_venta_efectivo IS NULL OR precio_venta_efectivo >= 0) "
        + "AND stock_minimo >= 0 AND estado IN ('activo', 'inactivo') AND moneda IN ('pesos', 'dolares')")
public class Articulo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String sku;

    @Column(nullable = false)
    private String nombre;

    private String marca;
    private String descripcion;

    @Column(name = "imagen_url", columnDefinition = "text")
    private String imagenUrl;

    @Column(name = "precio_venta", precision = 12, scale = 2)
    private BigDecimal precioVenta;

    @Column(name = "precio_venta_tarjeta", precision = 12, scale = 2)
    private BigDecimal precioVentaTarjeta;

    @Column(name = "precio_venta_efectivo", precision = 12, scale = 2)
    private BigDecimal precioVentaEfectivo;

    @Column(name = "ultimo_precio_compra", precision = 12, scale = 2)
    private BigDecimal ultimoPrecioCompra;

    /** Of all its prices */
    @Column(nullable = false)
    private String moneda = "pesos";

    @Column(name = "stock_minimo", nullable = false)
    private Integer stockMinimo = 0;

    @Column(nullable = false)
    private String estado = "activo";

    public boolean enDolares() {
        return "dolares".equals(moneda);
    }
}
