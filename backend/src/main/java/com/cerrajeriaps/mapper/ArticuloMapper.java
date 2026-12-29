package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;
import com.cerrajeriaps.entity.Articulo;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ArticuloMapper {
    @Mapping(target = "moneda", defaultValue = "pesos")
    Articulo toEntity(ArticuloRequest dto);

    ArticuloResponse toResponse(Articulo entity);
}
