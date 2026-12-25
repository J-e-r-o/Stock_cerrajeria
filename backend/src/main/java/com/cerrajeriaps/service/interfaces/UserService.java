package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.GoogleAccountRequest;
import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.UserResponse;

import java.util.List;
import java.util.UUID;

public interface UserService {
    List<UserResponse> findAll();
    UserResponse createUser(UserRequest userRequest);
    UserResponse updateUser(UserRequest userRequest, UUID publicId);
    /** Returns a new token: changing the password invalidates the previous ones. */
    LoginResponse updateCurrentUser(UserRequest userRequest, String email);
    /** Connects or disconnects the Google account. Returns a new token: the previous ones stop working. */
    LoginResponse updateCurrentUserGoogle(GoogleAccountRequest request, String email);
    /** From Personal, without the password of the user. Closes the sessions of the user. */
    void disconnectGoogle(UUID publicId);
    void deleteUser(UUID publicId, String currentEmail);
}
