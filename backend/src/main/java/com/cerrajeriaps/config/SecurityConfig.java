package com.cerrajeriaps.config;

import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.MailServiceImpl;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.DelegatingPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.text.Normalizer;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/** <a href="https://www.kindsonthegenius.com/how-to-authenticate-from-react-to-spring-boot/">...</a> **/
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final List<String> allowedOrigins;

    public SecurityConfig(@Value("${app.web-url}") String webUrl, @Value("${app.web-port}") int webPort,
                          @Value("${app.dev-origins:}") List<String> devOrigins) {
        allowedOrigins = Stream.concat(Stream.of(MailServiceImpl.publicUrl(webUrl, webPort)), devOrigins.stream()).toList();
    }

    /** The address of the frontend, and in dev also any port of localhost. */
    String[] allowedOrigins() {
        return allowedOrigins.toArray(String[]::new);
    }

    @Bean
    @Order(1)
    @ConditionalOnBooleanProperty("spring.h2.console.enabled")
    public SecurityFilterChain dbConsoleFilterChain(HttpSecurity httpSecurity) throws Exception {
        return httpSecurity
                .securityMatcher("/h2-console/**")
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .csrf(AbstractHttpConfigurer::disable)
                .headers(headers -> headers.frameOptions(frame -> frame.sameOrigin()))
                .build();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity httpSecurity,
            AuthenticationProvider authenticationProvider,
            JwtAuthenticationFilter jwtAuthenticationFilter) throws Exception {

        return httpSecurity
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/api/v1/auth/login",
                                "/api/v1/auth/google",
                                "/api/v1/auth/verify",
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/check-link",
                                "/api/v1/auth/reset-password",
                                "/api/v1/auth/accept-google",
                                "/api/v1/auth/confirm-email",
                                "/api/v1/auth/cancel-email",
                                "/api/v1/auth/setup",
                                "/api/v1/auth/confirm-setup",

                                // JwtChannelInterceptor checks the token: browsers cannot send it in the handshake
                                "/ws",

                                // API docs (disabled in prod)
                                "/swagger-ui.html",
                                "/swagger-ui/**",
                                "/v3/api-docs/**"
                        ).permitAll()
                        // An img tag cannot send the token
                        .requestMatchers(HttpMethod.GET, "/api/v1/imagenes/*").permitAll()
                        // Ajustes needs the list too, for the email that waits to be confirmed
                        .requestMatchers(HttpMethod.GET, "/api/v1/user").authenticated()
                        .requestMatchers("/api/v1/user/me/**").authenticated()
                        .requestMatchers("/api/v1/user/**").hasAuthority("ADMIN")
                        .anyRequest().authenticated()
                )
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                        // The default handler goes through /error, which would answer 401
                        .accessDeniedHandler((request, response, ex) -> response.setStatus(HttpStatus.FORBIDDEN.value())))
                .csrf(AbstractHttpConfigurer::disable)
                // As in nginx: the other subdomains may not have HTTPS
                .headers(headers -> headers.httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(false)))
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .authenticationProvider(authenticationProvider)
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        String idForEncode = "argon2"; // By default argon2
        Map<String, PasswordEncoder> encoders = new HashMap<>();

        encoders.put("argon2", new Argon2PasswordEncoder(
                16, 32, 1, 65536, 3
        ));

        PasswordEncoder encoder = new DelegatingPasswordEncoder(idForEncode, encoders);
        // NFC: some devices write the accents in another way, and the same password would not match
        return new PasswordEncoder() {
            @Override
            public String encode(CharSequence password) {
                return encoder.encode(Normalizer.normalize(password, Normalizer.Form.NFC));
            }

            @Override
            public boolean matches(CharSequence password, String encoded) {
                return encoder.matches(Normalizer.normalize(password, Normalizer.Form.NFC), encoded);
            }
        };
    }

    @Bean
    public UserDetailsService userDetailsService(UserRepository userRepository) {
        return username -> userRepository.findByEmail(username)
                .map(user -> org.springframework.security.core.userdetails.User
                        .withUsername(user.getEmail())
                        // Only used to check the session token: AuthServiceImpl checks the password
                        .password(user.sessionKey())
                        // Read in every request: who stops being an admin loses it at once
                        .authorities(user.isAdmin() ? new String[]{"USER", "ADMIN"} : new String[]{"USER"})
                        .build()
                )
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }


    @Bean
    public AuthenticationProvider authenticationProvider(
            UserDetailsService userDetailsService,
            PasswordEncoder passwordEncoder
    ) {
        DaoAuthenticationProvider provider =
                new DaoAuthenticationProvider(userDetailsService);

        provider.setPasswordEncoder(passwordEncoder);
        return provider;
    }


    /** Allow access in frontend **/
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(allowedOrigins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        configuration.setAllowCredentials(true);
        configuration.addAllowedHeader("*");
        configuration.setExposedHeaders(List.of("Authorization", "Content-Type"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
