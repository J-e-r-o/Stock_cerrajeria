package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.StockMensualRequest;
import com.cerrajeriaps.dto.response.StockMensualResponse;
import com.cerrajeriaps.entity.StockMensual;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface StockMensualMapper {
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "articulo", ignore = true)
    @Mapping(target = "almacen", ignore = true)
    StockMensual toEntity(StockMensualRequest dto);

    @Mapping(target = "periodo", source = "id.periodo")
    @Mapping(target = "articuloId", source = "id.articuloId")
    @Mapping(target = "almacenId", source = "id.almacenId")
    StockMensualResponse toResponse(StockMensual entity);
}
