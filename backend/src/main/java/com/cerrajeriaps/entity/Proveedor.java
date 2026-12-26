package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(name = "proveedor")
@Getter
@Setter
@NoArgsConstructor
@Check(constraints = "estado IN ('activo', 'inactivo') AND plazo_entrega_dias > 0")
public class Proveedor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nombre;

    private String contacto;
    private String email;

    @Column(name = "plazo_entrega_dias", nullable = false)
    @ColumnDefault("1")
    private Integer plazoEntregaDias = 1;

    @Column(nullable = false)
    private String estado = "activo";
}
