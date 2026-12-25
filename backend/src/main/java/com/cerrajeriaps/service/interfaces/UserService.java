package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.UserResponse;

import java.util.List;
import java.util.UUID;

public interface UserService {
    List<UserResponse> findAll();
    UserResponse createUser(UserRequest userRequest);
    UserResponse updateUser(UserRequest userRequest, UUID publicId, String currentEmail);
    /** Returns a new token: changing the password invalidates the previous ones. */
    LoginResponse updateCurrentUser(UserRequest userRequest, String email);
    void deleteUser(UUID publicId, String currentEmail);
}
