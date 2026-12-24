package com.cerrajeriaps.config;

import org.h2.server.web.JakartaWebServlet;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

@Configuration
@ConditionalOnBooleanProperty("spring.h2.console.enabled")
public class H2ConsoleConfig {

    @Bean
    static BeanPostProcessor h2ConsoleDefaultConnection(
            @Value("${spring.datasource.url}") String url,
            @Value("${spring.datasource.username}") String username) {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessBeforeInitialization(Object bean, String beanName) {
                if (bean instanceof ServletRegistrationBean<?> registration
                        && registration.getServlet() instanceof JakartaWebServlet) {
                    registration.addInitParameter("properties", writeSettings(url, username).toString());
                }
                return bean;
            }
        };
    }

    private static Path writeSettings(String url, String username) {
        Properties settings = new Properties();
        settings.setProperty("0", "PostgreSQL|org.postgresql.Driver|" + url + "|" + username);
        try {
            Path dir = Files.createTempDirectory("h2-console");
            try (OutputStream out = Files.newOutputStream(dir.resolve(".h2.server.properties"))) {
                settings.store(out, null);
            }
            return dir;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
