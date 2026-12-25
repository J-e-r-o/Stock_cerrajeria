package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.ArticuloCategoriaRequest;
import com.cerrajeriaps.dto.response.ArticuloCategoriaResponse;
import com.cerrajeriaps.entity.ArticuloCategoria;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ArticuloCategoriaMapper {
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "articulo", ignore = true)
    @Mapping(target = "categoria", ignore = true)
    ArticuloCategoria toEntity(ArticuloCategoriaRequest dto);

    @Mapping(target = "articuloId", source = "id.articuloId")
    @Mapping(target = "categoriaId", source = "id.categoriaId")
    ArticuloCategoriaResponse toResponse(ArticuloCategoria entity);
}
