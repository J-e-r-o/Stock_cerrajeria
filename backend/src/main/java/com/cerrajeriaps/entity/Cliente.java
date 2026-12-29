package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "cliente")
@Getter
@Setter
@NoArgsConstructor
@Check(constraints = "estado IN ('activo', 'inactivo')")
public class Cliente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nombre;

    private String email;

    @Column(nullable = false)
    private List<String> telefonos = new ArrayList<>();

    @Column(nullable = false)
    private String estado = "activo";
}
