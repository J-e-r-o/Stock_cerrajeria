package com.cerrajeriaps.mapper;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.UserResponse;
import com.cerrajeriaps.entity.User;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface UserMapper {

    User toEntity(UserRequest dto);

    @Mapping(target = "google", expression = "java(user.getGoogleId() != null)")
    UserResponse toResponse(User user);
}
