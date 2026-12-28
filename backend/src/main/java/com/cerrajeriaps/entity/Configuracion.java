package com.cerrajeriaps.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "configuracion")
@Getter
@Setter
@NoArgsConstructor
public class Configuracion {
    @Id
    @Column(length = 100)
    private String clave;

    @Column(columnDefinition = "text", nullable = false)
    private String valor;
}
