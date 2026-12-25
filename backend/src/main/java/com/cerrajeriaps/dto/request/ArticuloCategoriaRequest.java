package com.cerrajeriaps.dto.request;

import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

@Data
@NoArgsConstructor
public class ArticuloCategoriaRequest {
    @NotNull
    @Positive
    private Long articuloId;
    @NotNull
    @Positive
    private Long categoriaId;
}
