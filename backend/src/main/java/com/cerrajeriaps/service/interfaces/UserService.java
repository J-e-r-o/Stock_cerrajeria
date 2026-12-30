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
    /** From Personal: name, email and if it is an admin. Fails with a password, which only its owner can change. */
    UserResponse updateUser(UserRequest userRequest, UUID publicId, String currentEmail);
    /**
     * Returns a new token: changing the password invalidates the previous ones.
     * A new email is not applied yet: it waits for the link sent to it.
     */
    LoginResponse updateCurrentUser(UserRequest userRequest, String email);
    void cancelPendingEmail(String email);
    /** From the link sent to the new address. Closes the sessions of the user. */
    void confirmEmail(String token);
    /** From the link sent to the previous address. Also undoes a change that was already confirmed. */
    void cancelEmail(String token);
    /** Connects or disconnects the Google account. Returns a new token: the previous ones stop working. */
    LoginResponse updateCurrentUserGoogle(GoogleAccountRequest request, String email);
    /** From Personal, without the password of the user. Closes the sessions of the user. */
    void disconnectGoogle(UUID publicId);
    void deleteUser(UUID publicId, String currentEmail);
}
