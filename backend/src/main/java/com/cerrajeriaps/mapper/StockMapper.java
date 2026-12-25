package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.StockRequest;
import com.cerrajeriaps.dto.response.StockResponse;
import com.cerrajeriaps.entity.Stock;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface StockMapper {
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "articulo", ignore = true)
    @Mapping(target = "almacen", ignore = true)
    Stock toEntity(StockRequest dto);

    @Mapping(target = "articuloId", source = "id.articuloId")
    @Mapping(target = "almacenId", source = "id.almacenId")
    StockResponse toResponse(Stock entity);
}
