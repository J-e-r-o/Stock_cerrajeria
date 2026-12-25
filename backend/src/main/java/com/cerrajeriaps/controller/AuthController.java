package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.ForgotPasswordRequest;
import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.PasswordLinkRequest;
import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.service.interfaces.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest dto){
        LoginResponse response = authService.login(dto);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest dto){
        authService.forgotPassword(dto.getEmail());
        return ResponseEntity.noContent().build();
    }

    // POST, so the token does not end up in server logs
    @PostMapping("/check-link")
    public ResponseEntity<Void> checkPasswordLink(@Valid @RequestBody PasswordLinkRequest dto){
        authService.checkPasswordLink(dto.getToken());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest dto){
        authService.resetPassword(dto);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/verify")
    public ResponseEntity<TokenResponse> verify(HttpServletRequest request){
        return ResponseEntity.ok(authService.verifyUser(request));
    }
}
