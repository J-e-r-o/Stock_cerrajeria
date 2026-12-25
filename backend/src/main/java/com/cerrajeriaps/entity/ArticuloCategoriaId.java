package com.cerrajeriaps.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class ArticuloCategoriaId implements Serializable {

    @Column(name = "articulo_id")
    private Long articuloId;

    @Column(name = "categoria_id")
    private Long categoriaId;
}
