package com.cerrajeriaps.service;

import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.service.interfaces.JwtService;
import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

@Service
public class JwtServiceImpl implements JwtService {
    private static final Logger logger = LoggerFactory.getLogger(JwtServiceImpl.class);
    private static final String PASSWORD_CLAIM = "pwd";
    // Different claim, so that a mailed link is not a session and a session is not a mailed link
    private static final String PASSWORD_LINK_CLAIM = "link";
    private static final String EMAIL_CHANGE_CLAIM = "cancelEmail";
    private final PrivateKey privateKey;
    private final PublicKey publicKey;
    @Value("${security.jwt.expiration-time}")
    private long jwtExpiration;

    public JwtServiceImpl(
            @Value("${security.jwt.private-key-path}") String privateKeyPath,
            @Value("${security.jwt.public-key-path}") String publicKeyPath) {
        if (Files.exists(Paths.get(privateKeyPath)) && Files.exists(Paths.get(publicKeyPath))) {
            this.privateKey = this.loadPrivateKey(privateKeyPath);
            this.publicKey = this.loadPublicKey(publicKeyPath);
        } else {
            logger.warn("JWT key pair not found ({} / {}), generating a temporary one for this run", privateKeyPath, publicKeyPath);
            KeyPair keyPair = this.generateKeyPair();
            this.privateKey = keyPair.getPrivate();
            this.publicKey = keyPair.getPublic();
        }
    }

    @Override
    public String extractUsername(String token) {
        return this.extractClaim(token, Claims::getSubject);
    }

    @Override
    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        Claims claims = this.extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    @Override
    public String generateToken(User user) {
        return this.generateToken(Map.of(PASSWORD_CLAIM, fingerprint(user.sessionKey())), user.getEmail());
    }

    @Override
    public String generateToken(Map<String, Object> extraClaims, String id) {
        return this.buildToken(extraClaims, id, this.jwtExpiration);
    }

    @Override
    public long getExpirationTime() {
        return this.jwtExpiration;
    }

    @Override
    public boolean isTokenValid(String token, UserDetails userDetails) {
        try {
            String username = this.extractUsername(token);
            return username.equals(userDetails.getUsername()) && !this.isTokenExpired(token)
                    && this.matchesSession(token, userDetails.getPassword());
        } catch (JwtException e) {
            logger.warn("Token expired during validation {}", e.getMessage());
            return false;
        }
    }

    @Override
    public boolean matchesSession(String token, String sessionKey) {
        return this.claimMatches(token, PASSWORD_CLAIM, sessionKey);
    }

    @Override
    public String generatePasswordLinkToken(User user, Duration validity) {
        return this.buildToken(Map.of(PASSWORD_LINK_CLAIM, fingerprint(user.getPassword())), user.getEmail(), validity.toMillis());
    }

    @Override
    public boolean matchesPasswordLink(String token, String encodedPassword) {
        return this.claimMatches(token, PASSWORD_LINK_CLAIM, encodedPassword);
    }

    // The subject is not an email, so it can never be taken for a session or for a password link
    @Override
    public String generateEmailChangeToken(User user, boolean cancel, Duration validity) {
        return this.buildToken(
                Map.of(EMAIL_CHANGE_CLAIM, cancel, "from", user.getEmail(), "to", user.getPendingEmail()),
                user.getPublicId().toString(), validity.toMillis());
    }

    @Override
    public EmailChange readEmailChange(String token, boolean cancel) {
        Claims claims = this.extractAllClaims(token);
        if (!Boolean.valueOf(cancel).equals(claims.get(EMAIL_CHANGE_CLAIM, Boolean.class))) {
            throw new JwtException("Not an email change link of this kind");
        }
        return new EmailChange(UUID.fromString(claims.getSubject()),
                claims.get("from", String.class), claims.get("to", String.class));
    }

    private boolean claimMatches(String token, String claim, String value) {
        return fingerprint(value).equals(this.extractClaim(token, claims -> claims.get(claim, String.class)));
    }

    /** Digest of the salted hash: it changes with every password change and does not expose the hash. */
    private static String fingerprint(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public boolean isTokenExpired(String token) {
        try {
            Instant expiration = this.extractExpiration(token);
            return expiration == null || expiration.isBefore(Instant.now());
        } catch (ExpiredJwtException _) {
            return true;
        } catch (Exception e) {
            logger.error("Error while token verification {}", e.getMessage());
            return true;
        }
    }

    @Override
    public Instant extractExpiration(String token) {
        try {
            return this.extractClaim(token, Claims::getExpiration).toInstant();
        } catch (ExpiredJwtException e) {
            return e.getClaims().getExpiration().toInstant();
        } catch (Exception e) {
            logger.error("Error extracting expiration date {}", e.getMessage());
            return null;
        }
    }

    @Override
    public Instant extractEmisionDate(String token) {
        try {
            return this.extractClaim(token, Claims::getIssuedAt).toInstant();
        } catch (ExpiredJwtException e) {
            return e.getClaims().getIssuedAt().toInstant();
        } catch (Exception e) {
            logger.error("Error extracting emission date {}", e.getMessage());
            return null;
        }
    }

    private String buildToken(Map<String, Object> extraClaims, String id, long expiration) {
        Instant now = Instant.now();
        return Jwts.builder()
                .claims(extraClaims)
                .subject(id)
                .claim(Claims.ISSUED_AT, now.getEpochSecond())
                .claim(Claims.EXPIRATION, now.plusMillis(expiration).getEpochSecond())
                .signWith(this.privateKey, Jwts.SIG.RS256)
                .compact();
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(this.publicKey).build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private KeyPair generateKeyPair() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(2048);
            return generator.generateKeyPair();
        } catch (Exception e) {
            throw new IllegalStateException("Error generating temporary key pair", e);
        }
    }

    private PrivateKey loadPrivateKey(String path) {
        try {
            String key = Files.readString(Paths.get(path))
                    .replace("-----BEGIN PRIVATE KEY-----", "")
                    .replace("-----END PRIVATE KEY-----", "")
                    .replaceAll("\\s", "");
            byte[] decoded = Decoders.BASE64.decode(key);
            PKCS8EncodedKeySpec spec = new PKCS8EncodedKeySpec(decoded);
            return KeyFactory.getInstance("RSA").generatePrivate(spec);
        } catch (Exception e) {
            throw new IllegalStateException("Error loading private key", e);
        }
    }

    private PublicKey loadPublicKey(String path) {
        try {
            String key = Files.readString(Paths.get(path))
                    .replace("-----BEGIN PUBLIC KEY-----", "")
                    .replace("-----END PUBLIC KEY-----", "")
                    .replaceAll("\\s", "");
            byte[] decoded = Decoders.BASE64.decode(key);
            X509EncodedKeySpec spec = new X509EncodedKeySpec(decoded);
            return KeyFactory.getInstance("RSA").generatePublic(spec);
        } catch (Exception e) {
            throw new IllegalStateException("Error loading public key", e);
        }
    }
}
