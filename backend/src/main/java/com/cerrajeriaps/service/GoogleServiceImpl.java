package com.cerrajeriaps.service;

import com.cerrajeriaps.service.interfaces.GoogleService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;

@Service
@Slf4j
public class GoogleServiceImpl implements GoogleService {
    private static final String KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";

    private final String clientId;
    private final NimbusJwtDecoder decoder;

    public GoogleServiceImpl(@Value("${app.google-client-id:}") String clientId) {
        this.clientId = clientId.trim();
        SimpleClientHttpRequestFactory http = new SimpleClientHttpRequestFactory();
        http.setConnectTimeout(Duration.ofSeconds(5));
        http.setReadTimeout(Duration.ofSeconds(5));
        // Downloads the keys of Google the first time they are needed, not at startup
        this.decoder = NimbusJwtDecoder.withJwkSetUri(KEYS_URL).restOperations(new RestTemplate(http)).build();
        this.decoder.setJwtValidator(validator(this.clientId));
    }

    /** The audience matters: without it, a token that the user gave to any other website would work here. */
    static OAuth2TokenValidator<Jwt> validator(String clientId) {
        return new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(),
                new JwtClaimValidator<Object>("iss", issuer -> issuer != null
                        && List.of("https://accounts.google.com", "accounts.google.com").contains(issuer.toString())),
                new JwtClaimValidator<List<String>>("aud", audience -> audience != null && audience.contains(clientId)));
    }

    @Override
    public String clientId() {
        return clientId;
    }

    @Override
    public String accountId(String credential) {
        if (clientId.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El ingreso con Google no está configurado");
        }
        try {
            return decoder.decode(credential).getSubject();
        } catch (BadJwtException e) {
            log.info("Google token rejected: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se pudo verificar la cuenta de Google. Intente de nuevo.");
        } catch (JwtException e) {
            log.error("Could not get the keys of Google", e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo consultar a Google. Intente de nuevo más tarde.");
        }
    }
}
