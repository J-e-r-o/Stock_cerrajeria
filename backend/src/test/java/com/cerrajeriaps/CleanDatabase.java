package com.cerrajeriaps;

import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/** Deletes everything and creates the tables again. Only for tests that set the URL of stock_test. */
@TestConfiguration
class CleanDatabase {
    @Bean
    FlywayMigrationStrategy cleanAndMigrate() {
        return flyway -> {
            flyway.clean();
            flyway.migrate();
        };
    }
}
