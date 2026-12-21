package com.cerrajeriaps.service;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceImplTest {

    private JwtServiceImpl jwtService(long expirationMillis) {
        JwtServiceImpl service = new JwtServiceImpl("missing-private.pem", "missing-public.pem");
        ReflectionTestUtils.setField(service, "jwtExpiration", expirationMillis);
        return service;
    }

    @Test
    void generatedTokenCarriesSubjectAndDates() {
        JwtServiceImpl service = jwtService(60_000);
        Instant before = Instant.now().minusSeconds(1);

        String token = service.generateToken(Map.of(), "user@test.com");

        assertEquals("user@test.com", service.extractUsername(token));
        assertFalse(service.isTokenExpired(token));
        assertFalse(service.extractEmisionDate(token).isBefore(before));
        assertTrue(service.extractExpiration(token).isAfter(Instant.now().plusSeconds(50)));
    }

    @Test
    void expiredTokenIsReportedAsExpired() {
        JwtServiceImpl service = jwtService(-60_000);

        String token = service.generateToken(Map.of(), "user@test.com");

        assertTrue(service.isTokenExpired(token));
        assertNotNull(service.extractExpiration(token));
    }
}
