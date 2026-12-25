package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.MailService;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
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
