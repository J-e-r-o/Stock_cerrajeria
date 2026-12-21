package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.RegisterRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import jakarta.servlet.http.HttpServletRequest;

public interface AuthService {
    LoginResponse login(LoginRequest request);

    LoginResponse register(RegisterRequest request);

    TokenResponse verifyUser(HttpServletRequest request);
}
