package com.cerrajeriaps.service;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class GoogleServiceImplTest {

    private static boolean accepted(String issuer, String audience, Instant expiration) {
        Jwt token = Jwt.withTokenValue("token").header("alg", "RS256").subject("123")
                .claim("iss", issuer).audience(List.of(audience))
                .issuedAt(expiration.minusSeconds(3600)).expiresAt(expiration).build();
        return !GoogleServiceImpl.validator("mine").validate(token).hasErrors();
    }

    @Test
    void acceptsOnlyCurrentGoogleTokensForThisSite() {
        Instant later = Instant.now().plusSeconds(600);

        assertTrue(accepted("https://accounts.google.com", "mine", later));
        assertTrue(accepted("accounts.google.com", "mine", later));
        assertFalse(accepted("https://accounts.google.com", "another-site", later));
        assertFalse(accepted("https://evil.test", "mine", later));
        assertFalse(accepted("https://accounts.google.com", "mine", Instant.now().minusSeconds(600)));
    }

    @Test
    void rejectsEverythingWhenNotConfigured() {
        GoogleServiceImpl service = new GoogleServiceImpl("");

        assertThrows(ResponseStatusException.class, () -> service.accountId("token"));
    }
}
