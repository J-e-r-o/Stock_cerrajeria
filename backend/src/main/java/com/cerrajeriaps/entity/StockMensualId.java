package com.cerrajeriaps.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.LocalDate;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class StockMensualId implements Serializable {

    private LocalDate periodo;

    @Column(name = "articulo_id")
    private Long articuloId;

    @Column(name = "almacen_id")
    private Long almacenId;
}
