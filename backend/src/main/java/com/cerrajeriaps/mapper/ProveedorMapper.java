package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.ProveedorRequest;
import com.cerrajeriaps.dto.response.ProveedorResponse;
import com.cerrajeriaps.entity.Proveedor;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ProveedorMapper {
    Proveedor toEntity(ProveedorRequest dto);

    ProveedorResponse toResponse(Proveedor entity);
}
