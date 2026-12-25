package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.AlmacenRequest;
import com.cerrajeriaps.dto.response.AlmacenResponse;
import com.cerrajeriaps.entity.Almacen;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface AlmacenMapper {
    Almacen toEntity(AlmacenRequest dto);

    AlmacenResponse toResponse(Almacen entity);
}
