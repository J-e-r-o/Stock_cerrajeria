package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.ArticuloProveedorRequest;
import com.cerrajeriaps.dto.response.ArticuloProveedorResponse;
import com.cerrajeriaps.entity.ArticuloProveedor;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ArticuloProveedorMapper {
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "articulo", ignore = true)
    @Mapping(target = "proveedor", ignore = true)
    ArticuloProveedor toEntity(ArticuloProveedorRequest dto);

    @Mapping(target = "articuloId", source = "id.articuloId")
    @Mapping(target = "proveedorId", source = "id.proveedorId")
    ArticuloProveedorResponse toResponse(ArticuloProveedor entity);
}
