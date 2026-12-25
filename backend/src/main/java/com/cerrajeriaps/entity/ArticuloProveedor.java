package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;

@Entity
@Table(name = "articulo_proveedor")
@Getter
@Setter
@NoArgsConstructor
@Check(constraints = "precio_compra IS NULL OR precio_compra >= 0")
public class ArticuloProveedor {

    @EmbeddedId
    private ArticuloProveedorId id;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("articuloId")
    @JoinColumn(name = "articulo_id")
    private Articulo articulo;

    @ManyToOne(fetch = FetchType.LAZY)
    @MapsId("proveedorId")
    @JoinColumn(name = "proveedor_id")
    private Proveedor proveedor;

    @Column(name = "precio_compra", precision = 12, scale = 2)
    private BigDecimal precioCompra;
}
