package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.UserResponse;
import com.cerrajeriaps.entity.User;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface UserMapper {

    User toEntity(UserRequest dto);

    UserResponse toResponse(User user);
}
