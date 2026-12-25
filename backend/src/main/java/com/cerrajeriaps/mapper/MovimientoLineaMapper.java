package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.MovimientoLineaRequest;
import com.cerrajeriaps.dto.response.MovimientoLineaResponse;
import com.cerrajeriaps.entity.MovimientoLinea;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface MovimientoLineaMapper {
    @Mapping(target = "movimiento", ignore = true)
    @Mapping(target = "articulo", ignore = true)
    @Mapping(target = "proveedor", ignore = true)
    MovimientoLinea toEntity(MovimientoLineaRequest dto);

    @Mapping(target = "movimientoId", source = "movimiento.id")
    @Mapping(target = "articuloId", source = "articulo.id")
    @Mapping(target = "proveedorId", source = "proveedor.id")
    MovimientoLineaResponse toResponse(MovimientoLinea entity);
}
