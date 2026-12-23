package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.UserResponse;

import java.util.UUID;

public interface UserService {
    UserResponse createUser(UserRequest userRequest);
    UserResponse updateUser(UserRequest userRequest, UUID publicId);
    void deleteUser(UUID publicId);
}
