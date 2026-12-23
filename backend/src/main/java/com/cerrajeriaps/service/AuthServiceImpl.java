package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.RegisterRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.AuthService;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.cerrajeriaps.service.interfaces.UserService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;

@Service
@Slf4j
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;

    private final PasswordEncoder passwordEncoder;

    private final JwtService jwtService;

    private final UserService userService;

    public AuthServiceImpl(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService, UserService userService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.userService = userService;
    }

    @Override
    public LoginResponse login(LoginRequest request) {

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "User not found")
                );

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Email or password incorrect");
        }

        String jwtToken = jwtService.generateToken(user);

        return new LoginResponse(
                jwtToken,
                user.getEmail(),
                user.getName(),
                "User " + user.getEmail() + " logged successfully");
    }

    @Override
    public LoginResponse register(RegisterRequest request) {

        // Create user
        userService.createUser(request);

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "User not found")
                );

        String jwtToken = jwtService.generateToken(user);

        return new LoginResponse(
                jwtToken,
                user.getEmail(),
                user.getName(),
                "User " + user.getEmail() + " logged successfully");

    }

    @Override
    public TokenResponse verifyUser(HttpServletRequest request) {
        String token = this.getToken(request);
        log.info("Token: {}", token);
        String userEmail = this.jwtService.extractUsername(token);

        boolean verified = false;
        Instant expirationDate = null;
        Instant emissionDate = null;
        if (!token.isEmpty() && userRepository.findByEmail(userEmail).isPresent()) {
            verified = !jwtService.isTokenExpired(token);
            expirationDate = this.jwtService.extractExpiration(token);
            emissionDate = this.jwtService.extractEmisionDate(token);
        }
        return new TokenResponse(verified, emissionDate, expirationDate);

    }

    private String getToken(HttpServletRequest request){
        String authHeader = request.getHeader("Authorization");
        if (authHeader.startsWith("Bearer ")){
            return request.getHeader("Authorization").substring(7);
        }
        return "";
    }
}
