package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoResponse;
import com.cerrajeriaps.entity.Movimiento;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface MovimientoMapper {
    @Mapping(target = "almacenOrigen", ignore = true)
    @Mapping(target = "almacenDestino", ignore = true)
    @Mapping(target = "cliente", ignore = true)
    Movimiento toEntity(MovimientoRequest dto);

    @Mapping(target = "almacenOrigenId", source = "almacenOrigen.id")
    @Mapping(target = "almacenDestinoId", source = "almacenDestino.id")
    @Mapping(target = "clienteId", source = "cliente.id")
    MovimientoResponse toResponse(Movimiento entity);
}
