package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.entity.User;
import io.jsonwebtoken.Claims;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

public interface JwtService {
    String extractUsername(String token);

    <T> T extractClaim(String token, Function<Claims, T> claimsResolver);

    String generateToken(User user);

    String generateToken(Map<String, Object> extraClaims, String id);

    long getExpirationTime();

    boolean isTokenValid(String token, UserDetails userDetails);

    /** False when the password or the Google account changed after the token was issued. */
    boolean matchesSession(String token, String sessionKey);

    /** For the links sent by mail: only lets the user choose a password, it is not a session. */
    String generatePasswordLinkToken(User user, Duration validity);

    /** False when the link was already used, because the password changed. */
    boolean matchesPasswordLink(String token, String encodedPassword);

    /** For the two links of an email change: one confirms it, the other cancels it. */
    String generateEmailChangeToken(User user, boolean cancel, Duration validity);

    /** Fails when the token is not the link that confirms, or cancels, an email change. */
    EmailChange readEmailChange(String token, boolean cancel);

    record EmailChange(UUID publicId, String from, String to) { }

    boolean isTokenExpired(String token);

    Instant extractExpiration(String token);

    Instant extractEmisionDate(String token);
}
