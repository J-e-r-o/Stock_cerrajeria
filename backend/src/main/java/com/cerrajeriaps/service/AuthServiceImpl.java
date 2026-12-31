package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.AcceptGoogleRequest;
import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.request.SetupRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.AuthService;
import com.cerrajeriaps.service.interfaces.GoogleService;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.cerrajeriaps.service.interfaces.MailService;
import com.cerrajeriaps.validation.NewPassword;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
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

    private static final Duration SETUP_VALIDITY = Duration.ofHours(24);

    private static final int MAX_LOGIN_ATTEMPTS = 10;

    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    private record LoginAttempts(int count, Instant since) { }

    private record LoginSource(String email, String ip) { }

    // By email and IP: with the email alone, anyone could block the login of another person
    private final Map<LoginSource, LoginAttempts> loginAttempts = new ConcurrentHashMap<>();

    // shortcut: both maps are kept in memory, move to the database if the backend ever runs in more than one instance
    private final Map<String, Instant> lastResetMail = new HashMap<>();

    // 48 random bits: too many to guess, so attempts are not limited. A new one in every start
    private final String setupCode = UUID.randomUUID().toString().substring(0, 13);

    @Value("${app.web-url}")
    private String webUrl;

    @Value("${app.web-port}")
    private int webPort;

    private record PendingSetup(User user, String token, Instant sentAt) { }

    // shortcut: only the last request, in memory. After a restart it has to be asked for again
    private PendingSetup pendingSetup;

    public AuthServiceImpl(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                           MailService mailService, GoogleService googleService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.mailService = mailService;
        this.googleService = googleService;
    }

    @Override
    public LoginResponse login(LoginRequest request, String ip) {
        LoginSource source = new LoginSource(request.getEmail(), ip);

        if (!canTryLogin(source)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Demasiados intentos. Intente de nuevo en " + LOGIN_WINDOW.toMinutes() + " minutos.");
        }

        User user = userRepository.findByEmail(request.getEmail()).orElse(null);
        if (user == null) {
            // Takes as long as checking a password, so the time does not reveal that the email has no account
            passwordEncoder.encode(request.getPassword());
        }
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword()) || user.passwordBlocked()) {
            if (user != null) {
                userRepository.countFailedPassword(user.getId());
            }
            // The same when it is blocked: another message would reveal that the email has an account
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Email o contraseña incorrectos. Si no puede ingresar, elija otra desde «¿Olvidó su contraseña?»");
        }
        userRepository.clearFailedPasswords(user.getId());
        loginAttempts.remove(source);

        return openSession(user);
    }

    @Override
    public LoginResponse loginWithGoogle(String credential) {
        return openSession(userRepository.findByGoogleId(googleService.accountId(credential))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Esa cuenta de Google no está conectada. Ingrese con su contraseña y conéctela desde Ajustes.")));
    }

    private LoginResponse openSession(User user) {
        String jwtToken = jwtService.generateToken(user);

        return new LoginResponse(
                jwtToken,
                user.getEmail(),
                user.getName(),
                "User " + user.getEmail() + " logged successfully",
                user.getGoogleId() != null,
                user.isHasPassword());
    }

    /** Counted before checking the password, so simultaneous attempts cannot exceed the limit. */
    private boolean canTryLogin(LoginSource source) {
        Instant now = Instant.now();
        loginAttempts.values().removeIf(attempts -> attempts.since().plus(LOGIN_WINDOW).isBefore(now));
        return loginAttempts.merge(source, new LoginAttempts(1, now),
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
        NewPassword.Validator.rejectPersonal(request.getPassword(), user.getName(), user.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setHasPassword(true);
        userRepository.save(user);
        userRepository.clearFailedPasswords(user.getId());
        loginAttempts.keySet().removeIf(source -> source.email().equals(user.getEmail()));
    }

    @Override
    public boolean checkPasswordLink(String token) {
        return isInvitation(findByPasswordLink(token));
    }

    /** Also who was left without Google from Personal: like a new user, has no way to enter yet. */
    private static boolean isInvitation(User user) {
        return !user.isHasPassword() && user.getGoogleId() == null;
    }

    @Override
    public LoginResponse acceptWithGoogle(AcceptGoogleRequest request) {
        User user = findByPasswordLink(request.getToken());
        if (!isInvitation(user)) {
            throw invalidLink("Este enlace solo sirve para elegir una contraseña.");
        }
        String googleId = googleService.accountId(request.getCredential());
        if (userRepository.findByGoogleId(googleId).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esa cuenta de Google ya está conectada a otro usuario");
        }
        user.setGoogleId(googleId);
        // Another random one: the link depends on the password, so it stops working
        user.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
        return openSession(userRepository.save(user));
    }

    private User findByPasswordLink(String token) {
        try {
            return userRepository.findByEmail(jwtService.extractUsername(token))
                    .filter(user -> jwtService.matchesPasswordLink(token, user.getPassword()))
                    .orElseThrow(() -> invalidLink("Este enlace ya se usó. Solicite uno nuevo."));
        } catch (ExpiredJwtException e) {
            throw invalidLink("El plazo de este enlace ya venció. Solicite uno nuevo.");
        } catch (JwtException | IllegalArgumentException e) {
            throw invalidLink("El enlace no es válido. Solicite uno nuevo.");
        }
    }

    // Once ready: in dev the initial user already exists by then
    @EventListener(ApplicationReadyEvent.class)
    void printSetupLink() {
        if (needsSetup()) {
            // After the #, so the code never reaches the logs of nginx
            log.warn("No hay usuarios! Enlace para crear el primero: {}/configurar#codigo={}",
                    MailServiceImpl.publicUrl(webUrl, webPort), setupCode);
        }
    }

    @Override
    public boolean needsSetup() {
        return userRepository.count() == 0;
    }

    @Override
    public synchronized void requestSetup(SetupRequest request) {
        checkNeedsSetup();
        if (!setupCode.equals(request.getCode().strip())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Este enlace ya no sirve. Abra el último que aparece en los logs del backend.");
        }
        Instant now = Instant.now();
        if (pendingSetup != null && pendingSetup.sentAt().plus(RESET_COOLDOWN).isAfter(now)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Ya se envió un correo. Espere un minuto para solicitar otro.");
        }
        NewPassword.Validator.rejectPersonal(request.getPassword(), request.getName(), request.getEmail());
        User user = User.builder().name(request.getName()).email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword())).admin(true).build();
        String token = UUID.randomUUID().toString();
        mailService.sendSetupConfirmation(user, token);
        pendingSetup = new PendingSetup(user, token, now);
    }

    // Synchronized: two links opened at once cannot create two first users
    @Override
    public synchronized void confirmSetup(String token) {
        checkNeedsSetup();
        if (pendingSetup == null || !pendingSetup.token().equals(token)
                || pendingSetup.sentAt().plus(SETUP_VALIDITY).isBefore(Instant.now())) {
            throw invalidLink("Este enlace ya no sirve. Complete los datos de nuevo.");
        }
        userRepository.save(pendingSetup.user());
        pendingSetup = null;
    }

    private void checkNeedsSetup() {
        if (!needsSetup()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El sistema ya tiene usuarios. Ingrese con el suyo.");
        }
    }

    private static ResponseStatusException invalidLink(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
