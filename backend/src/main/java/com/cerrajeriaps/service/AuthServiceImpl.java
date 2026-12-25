package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.AuthService;
import com.cerrajeriaps.service.interfaces.GoogleService;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.cerrajeriaps.service.interfaces.MailService;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;


@Service
@Slf4j
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;

    private final PasswordEncoder passwordEncoder;

    private final JwtService jwtService;

    private final MailService mailService;

    private final GoogleService googleService;

    private static final Duration RESET_COOLDOWN = Duration.ofMinutes(1);

    private static final int MAX_LOGIN_ATTEMPTS = 10;

    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    private record LoginAttempts(int count, Instant since) { }

    // By email and not by IP: behind nginx and Docker every request comes from the same address
    private final Map<String, LoginAttempts> loginAttempts = new ConcurrentHashMap<>();

    // shortcut: both maps are kept in memory, move to the database if the backend ever runs in more than one instance
    private final Map<String, Instant> lastResetMail = new HashMap<>();

    public AuthServiceImpl(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                           MailService mailService, GoogleService googleService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.mailService = mailService;
        this.googleService = googleService;
    }

    @Override
    public LoginResponse login(LoginRequest request) {

        if (!canTryLogin(request.getEmail())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Demasiados intentos. Probá de nuevo en " + LOGIN_WINDOW.toMinutes() + " minutos.");
        }

        User user = userRepository.findByEmail(request.getEmail()).orElse(null);
        if (user == null) {
            // Takes as long as checking a password, so the time does not reveal that the email has no account
            passwordEncoder.encode(request.getPassword());
        }
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email o contraseña incorrectos");
        }
        loginAttempts.remove(request.getEmail());

        return openSession(user);
    }

    @Override
    public LoginResponse loginWithGoogle(String credential) {
        return openSession(userRepository.findByGoogleId(googleService.accountId(credential))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Esa cuenta de Google no está conectada. Ingresá con tu contraseña y conectala desde Ajustes.")));
    }

    private LoginResponse openSession(User user) {
        String jwtToken = jwtService.generateToken(user);

        return new LoginResponse(
                jwtToken,
                user.getEmail(),
                user.getName(),
                "User " + user.getEmail() + " logged successfully",
                user.getGoogleId() != null);
    }

    /** Counted before checking the password, so simultaneous attempts cannot exceed the limit. */
    private boolean canTryLogin(String email) {
        Instant now = Instant.now();
        loginAttempts.values().removeIf(attempts -> attempts.since().plus(LOGIN_WINDOW).isBefore(now));
        return loginAttempts.merge(email, new LoginAttempts(1, now),
                (old, first) -> new LoginAttempts(old.count() + 1, old.since())).count() <= MAX_LOGIN_ATTEMPTS;
    }

    @Override
    public TokenResponse verifyUser(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ") || authHeader.length() == 7) {
            return new TokenResponse(false, null, null);
        }
        String token = authHeader.substring(7);
        try {
            boolean current = userRepository.findByEmail(jwtService.extractUsername(token))
                    .filter(user -> jwtService.matchesSession(token, user.sessionKey()))
                    .isPresent();
            if (current) {
                return new TokenResponse(true, jwtService.extractEmisionDate(token), jwtService.extractExpiration(token));
            }
        } catch (JwtException e) {
            log.info("Token rejected: {}", e.getMessage());
        }
        return new TokenResponse(false, null, null);
    }

    /** Same outcome whether the user exists or not, so it cannot be used to find out who has an account. */
    @Override
    public void forgotPassword(String email) {
        userRepository.findByEmail(email)
                .filter(user -> canSendReset(user.getEmail()))
                .ifPresent(mailService::sendPasswordReset);
    }

    private synchronized boolean canSendReset(String email) {
        Instant now = Instant.now();
        Instant last = lastResetMail.get(email);
        if (last != null && last.plus(RESET_COOLDOWN).isAfter(now)) {
            return false;
        }
        lastResetMail.put(email, now);
        return true;
    }

    @Override
    public void resetPassword(ResetPasswordRequest request) {
        User user = findByPasswordLink(request.getToken());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        userRepository.save(user);
        loginAttempts.remove(user.getEmail());
    }

    @Override
    public void checkPasswordLink(String token) {
        findByPasswordLink(token);
    }

    private User findByPasswordLink(String token) {
        try {
            return userRepository.findByEmail(jwtService.extractUsername(token))
                    .filter(user -> jwtService.matchesPasswordLink(token, user.getPassword()))
                    .orElseThrow(() -> invalidLink("Este enlace ya se usó. Pedí uno nuevo."));
        } catch (ExpiredJwtException e) {
            throw invalidLink("El plazo de este enlace ya venció. Pedí uno nuevo.");
        } catch (JwtException | IllegalArgumentException e) {
            throw invalidLink("El enlace no es válido. Pedí uno nuevo.");
        }
    }

    private static ResponseStatusException invalidLink(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
