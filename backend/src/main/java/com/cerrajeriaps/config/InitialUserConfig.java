package com.cerrajeriaps.config;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** Not in prod: there the first user is created from the frontend, once its email is confirmed. */
@Configuration
@Profile("!prod")
public class InitialUserConfig {
    private static final Logger logger = LoggerFactory.getLogger(InitialUserConfig.class);

    @Bean
    ApplicationRunner initialUser(
            UserRepository userRepository,
            UserService userService,
            @Value("${app.initial-user.name}") String name,
            @Value("${app.initial-user.email}") String email,
            @Value("${app.initial-user.password}") String password) {
        if (name.isBlank() || email.isBlank() || password.isBlank()) {
            throw new IllegalStateException("ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required: set them in .env");
        }
        return args -> {
            if (userRepository.count() == 0) {
                userService.createUser(UserRequest.builder().name(name).email(email).password(password).admin(true).build());
                logger.info("Initial user created: {}", email);
            }
        };
    }
}
