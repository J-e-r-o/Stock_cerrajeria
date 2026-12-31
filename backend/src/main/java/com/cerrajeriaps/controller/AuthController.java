package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.AcceptGoogleRequest;
import com.cerrajeriaps.dto.request.ForgotPasswordRequest;
import com.cerrajeriaps.dto.request.GoogleLoginRequest;
import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.MailLinkRequest;
import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.request.SetupRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.service.interfaces.AuthService;
import com.cerrajeriaps.service.interfaces.GoogleService;
import com.cerrajeriaps.service.interfaces.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final GoogleService googleService;
    private final UserService userService;

    public AuthController(AuthService authService, GoogleService googleService, UserService userService) {
        this.authService = authService;
        this.googleService = googleService;
        this.userService = userService;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest dto, HttpServletRequest request){
        LoginResponse response = authService.login(dto, request.getRemoteAddr());
        return ResponseEntity.ok(response);
    }

    @GetMapping("/google")
    public ResponseEntity<Map<String, String>> googleClientId(){
        return ResponseEntity.ok(Map.of("clientId", googleService.clientId()));
    }

    @PostMapping("/google")
    public ResponseEntity<LoginResponse> loginWithGoogle(@Valid @RequestBody GoogleLoginRequest dto){
        return ResponseEntity.ok(authService.loginWithGoogle(dto.getCredential()));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest dto){
        authService.forgotPassword(dto.getEmail());
        return ResponseEntity.noContent().build();
    }

    // POST, so the token does not end up in server logs
    @PostMapping("/check-link")
    public ResponseEntity<Map<String, Boolean>> checkPasswordLink(@Valid @RequestBody MailLinkRequest dto){
        return ResponseEntity.ok(Map.of("invitation", authService.checkPasswordLink(dto.getToken())));
    }

    @PostMapping("/accept-google")
    public ResponseEntity<LoginResponse> acceptWithGoogle(@Valid @RequestBody AcceptGoogleRequest dto){
        return ResponseEntity.ok(authService.acceptWithGoogle(dto));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest dto){
        authService.resetPassword(dto);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/confirm-email")
    public ResponseEntity<Void> confirmEmail(@Valid @RequestBody MailLinkRequest dto){
        userService.confirmEmail(dto.getToken());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/cancel-email")
    public ResponseEntity<Void> cancelEmail(@Valid @RequestBody MailLinkRequest dto){
        userService.cancelEmail(dto.getToken());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/setup")
    public ResponseEntity<Map<String, Boolean>> needsSetup(){
        return ResponseEntity.ok(Map.of("required", authService.needsSetup()));
    }

    @PostMapping("/setup")
    public ResponseEntity<Void> requestSetup(@Valid @RequestBody SetupRequest dto){
        authService.requestSetup(dto);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/confirm-setup")
    public ResponseEntity<Void> confirmSetup(@Valid @RequestBody MailLinkRequest dto){
        authService.confirmSetup(dto.getToken());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/verify")
    public ResponseEntity<TokenResponse> verify(HttpServletRequest request){
        return ResponseEntity.ok(authService.verifyUser(request));
    }
}
