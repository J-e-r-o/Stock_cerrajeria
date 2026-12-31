package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.request.SetupRequest;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.MailService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

class AuthServiceImplTest {

    private static final User USER = User.builder().email("user@test.com").password("hash").build();

    private final UserRepository userRepository = mock(UserRepository.class);
    private final MailService mailService = mock(MailService.class);
    private final JwtServiceImpl jwtService = jwtService(60_000);
    private final AuthServiceImpl authService = new AuthServiceImpl(userRepository, null, jwtService, mailService, null);

    private static JwtServiceImpl jwtService(long expirationMillis) {
        JwtServiceImpl service = new JwtServiceImpl("missing-private.pem", "missing-public.pem");
        ReflectionTestUtils.setField(service, "jwtExpiration", expirationMillis);
        return service;
    }

    private TokenResponse verify(String authorization) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        if (authorization != null) {
            request.addHeader("Authorization", authorization);
        }
        return authService.verifyUser(request);
    }

    @Test
    void validTokenOfExistingUserIsVerified() {
        when(userRepository.findByEmail("user@test.com")).thenReturn(Optional.of(USER));

        TokenResponse response = verify("Bearer " + jwtService.generateToken(USER));

        assertTrue(response.isVerified());
        assertNotNull(response.getEmittedDate());
        assertNotNull(response.getExpirationDate());
    }

    @Test
    void validTokenOfDeletedUserIsNotVerified() {
        when(userRepository.findByEmail("user@test.com")).thenReturn(Optional.empty());

        assertFalse(verify("Bearer " + jwtService.generateToken(USER)).isVerified());
    }

    @Test
    void tokenIssuedBeforePasswordChangeIsNotVerified() {
        String token = jwtService.generateToken(USER);
        when(userRepository.findByEmail("user@test.com"))
                .thenReturn(Optional.of(User.builder().email("user@test.com").password("new-hash").build()));

        assertFalse(verify("Bearer " + token).isVerified());
    }

    @Test
    void repeatedResetRequestsSendOneMail() {
        when(userRepository.findByEmail("user@test.com")).thenReturn(Optional.of(USER));

        authService.forgotPassword("user@test.com");
        authService.forgotPassword("user@test.com");

        Mockito.verify(mailService).sendPasswordReset(USER);
    }

    @Test
    void expiredLinkCannotResetPassword() {
        when(userRepository.findByEmail("user@test.com")).thenReturn(Optional.of(USER));
        ResetPasswordRequest request = new ResetPasswordRequest();
        request.setPassword("nueva");
        request.setToken(jwtService.generatePasswordLinkToken(USER, Duration.ofMinutes(-1)));

        assertThrows(ResponseStatusException.class, () -> authService.resetPassword(request));
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> authService.checkPasswordLink(request.getToken()));
        assertTrue(error.getReason().contains("venció"));
    }

    @Test
    void firstUserIsCreatedOnlyFromTheMailedLink() {
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        when(encoder.encode("clave")).thenReturn("hash");
        AuthServiceImpl service = new AuthServiceImpl(userRepository, encoder, jwtService, mailService, null);
        SetupRequest request = new SetupRequest();
        request.setName("Ana");
        request.setEmail("ana@test.com");
        request.setPassword("clave");

        request.setCode("otro");
        assertSetupFails(HttpStatus.BAD_REQUEST, () -> service.requestSetup(request));
        Mockito.verify(mailService, never()).sendSetupConfirmation(any(), any());
        request.setCode((String) ReflectionTestUtils.getField(service, "setupCode"));

        // A mail that fails does not count: it can be asked for again right away
        doThrow(new ResponseStatusException(HttpStatus.BAD_GATEWAY)).when(mailService).sendSetupConfirmation(any(), any());
        assertSetupFails(HttpStatus.BAD_GATEWAY, () -> service.requestSetup(request));
        doNothing().when(mailService).sendSetupConfirmation(any(), any());
        service.requestSetup(request);
        assertSetupFails(HttpStatus.TOO_MANY_REQUESTS, () -> service.requestSetup(request));

        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        Mockito.verify(mailService, Mockito.times(2)).sendSetupConfirmation(any(), token.capture());
        assertSetupFails(HttpStatus.BAD_REQUEST, () -> service.confirmSetup("otro"));
        Mockito.verify(userRepository, never()).save(any());

        service.confirmSetup(token.getValue());
        ArgumentCaptor<User> user = ArgumentCaptor.forClass(User.class);
        Mockito.verify(userRepository).save(user.capture());
        assertEquals("ana@test.com", user.getValue().getEmail());
        assertEquals("hash", user.getValue().getPassword());
        assertTrue(user.getValue().isAdmin());

        when(userRepository.count()).thenReturn(1L);
        assertSetupFails(HttpStatus.CONFLICT, () -> service.requestSetup(request));
        assertSetupFails(HttpStatus.CONFLICT, () -> service.confirmSetup(token.getValue()));
    }

    private static void assertSetupFails(HttpStatus status, Runnable action) {
        assertEquals(status, assertThrows(ResponseStatusException.class, action::run).getStatusCode());
    }

    @Test
    void missingOrMalformedHeaderIsNotVerified() {
        assertFalse(verify(null).isVerified());
        assertFalse(verify("Basic dXNlcjpwYXNz").isVerified());
        assertFalse(verify("Bearer ").isVerified());
        assertFalse(verify("Bearer not-a-jwt").isVerified());
    }

    @Test
    void expiredTokenIsNotVerified() {
        when(userRepository.findByEmail("user@test.com")).thenReturn(Optional.of(USER));
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", -60_000L);

        assertFalse(verify("Bearer " + jwtService.generateToken(USER)).isVerified());
    }

    @Test
    void tokenSignedWithAnotherKeyIsNotVerified() {
        when(userRepository.findByEmail("user@test.com")).thenReturn(Optional.of(USER));

        assertFalse(verify("Bearer " + jwtService(60_000).generateToken(USER)).isVerified());
    }
}
