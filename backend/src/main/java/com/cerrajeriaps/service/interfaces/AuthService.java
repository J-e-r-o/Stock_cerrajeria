package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import jakarta.servlet.http.HttpServletRequest;

public interface AuthService {
    LoginResponse login(LoginRequest request);

    /** Only for users who connected that Google account before. */
    LoginResponse loginWithGoogle(String credential);

    TokenResponse verifyUser(HttpServletRequest request);

    void forgotPassword(String email);

    /** Fails when the link sent by mail expired or was already used. */
    void checkPasswordLink(String token);

    void resetPassword(ResetPasswordRequest request);
}
