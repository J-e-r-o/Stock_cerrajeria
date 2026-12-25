package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.entity.User;
import io.jsonwebtoken.Claims;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.Instant;
import java.util.Map;
import java.util.function.Function;

public interface JwtService {
    String extractUsername(String token);

    <T> T extractClaim(String token, Function<Claims, T> claimsResolver);

    String generateToken(User user);

    String generateToken(Map<String, Object> extraClaims, String id);

    long getExpirationTime();

    boolean isTokenValid(String token, UserDetails userDetails);

    /** False when the password changed after the token was issued. */
    boolean matchesPassword(String token, String encodedPassword);

    boolean isTokenExpired(String token);

    Instant extractExpiration(String token);

    Instant extractEmisionDate(String token);
}
