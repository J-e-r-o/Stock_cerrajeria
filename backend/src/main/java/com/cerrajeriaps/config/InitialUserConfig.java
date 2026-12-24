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

@Configuration
public class InitialUserConfig {
    private static final Logger logger = LoggerFactory.getLogger(InitialUserConfig.class);

    @Bean
    ApplicationRunner initialUser(
            UserRepository userRepository,
            UserService userService,
            @Value("${app.initial-user.name}") String name,
            @Value("${app.initial-user.email}") String email,
            @Value("${app.initial-user.password}") String password) {
        return args -> {
            if (userRepository.count() > 0) {
                return;
            }
            if (email.isBlank() || password.isBlank()) {
                logger.warn("No users exist and ADMIN_EMAIL/ADMIN_PASSWORD are not set: nobody can log in");
                return;
            }
            userService.createUser(UserRequest.builder().name(name).email(email).password(password).build());
            logger.info("Initial user created: {}", email);
        };
    }
}
