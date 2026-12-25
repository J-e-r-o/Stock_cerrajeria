package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;
import com.cerrajeriaps.entity.Articulo;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ArticuloMapper {
    Articulo toEntity(ArticuloRequest dto);

    ArticuloResponse toResponse(Articulo entity);
}
