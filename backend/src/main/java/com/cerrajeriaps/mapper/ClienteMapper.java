package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.ClienteRequest;
import com.cerrajeriaps.dto.response.ClienteResponse;
import com.cerrajeriaps.entity.Cliente;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ClienteMapper {
    Cliente toEntity(ClienteRequest dto);

    ClienteResponse toResponse(Cliente entity);
}
