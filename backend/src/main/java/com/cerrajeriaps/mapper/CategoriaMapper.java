package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.CategoriaRequest;
import com.cerrajeriaps.dto.response.CategoriaResponse;
import com.cerrajeriaps.entity.Categoria;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface CategoriaMapper {
    @Mapping(target = "categoriaPadre", ignore = true)
    Categoria toEntity(CategoriaRequest dto);

    @Mapping(target = "categoriaPadreId", source = "categoriaPadre.id")
    CategoriaResponse toResponse(Categoria entity);
}
