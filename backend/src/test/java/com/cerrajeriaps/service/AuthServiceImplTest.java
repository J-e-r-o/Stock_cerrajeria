package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.response.TokenResponse;
import com.cerrajeriaps.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AuthServiceImplTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final JwtServiceImpl jwtService = jwtService(60_000);
    private final AuthServiceImpl authService = new AuthServiceImpl(userRepository, null, jwtService);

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
        when(userRepository.existsByEmail("user@test.com")).thenReturn(true);

        TokenResponse response = verify("Bearer " + jwtService.generateToken(Map.of(), "user@test.com"));

        assertTrue(response.isVerified());
        assertNotNull(response.getEmittedDate());
        assertNotNull(response.getExpirationDate());
    }

    @Test
    void validTokenOfDeletedUserIsNotVerified() {
        when(userRepository.existsByEmail("user@test.com")).thenReturn(false);

        assertFalse(verify("Bearer " + jwtService.generateToken(Map.of(), "user@test.com")).isVerified());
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
        when(userRepository.existsByEmail("user@test.com")).thenReturn(true);
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", -60_000L);

        assertFalse(verify("Bearer " + jwtService.generateToken(Map.of(), "user@test.com")).isVerified());
    }

    @Test
    void tokenSignedWithAnotherKeyIsNotVerified() {
        when(userRepository.existsByEmail("user@test.com")).thenReturn(true);

        assertFalse(verify("Bearer " + jwtService(60_000).generateToken(Map.of(), "user@test.com")).isVerified());
    }
}
