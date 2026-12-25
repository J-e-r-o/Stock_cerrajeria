package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

@Entity
@Table(name = "proveedor")
@Getter
@Setter
@NoArgsConstructor
@Check(constraints = "estado IN ('activo', 'inactivo')")
public class Proveedor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nombre;

    private String contacto;
    private String email;

    @Column(nullable = false)
    private String estado = "activo";
}
