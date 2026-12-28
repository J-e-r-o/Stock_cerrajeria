package com.cerrajeriaps.validation;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Rules of NIST SP 800-63B-4 for a password without a second factor: 15 characters, not a common one, and nothing
 * about which characters it has. A blank one passes: whether it is required depends on the request.
 */
@Target(ElementType.FIELD)
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = NewPassword.Validator.class)
public @interface NewPassword {
    /** Also in NewPasswordFields.tsx */
    int MIN_LENGTH = 15;

    String message() default "";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<NewPassword, String> {
        private static final Set<String> COMMON = readCommon();

        @Override
        public boolean isValid(String password, ConstraintValidatorContext context) {
            if (password == null || password.isBlank()) {
                return true;
            }
            String lower = Normalizer.normalize(password, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
            // Also with numbers or symbols around, and a short piece repeated: "password1234567", "abcabcabcabcabc"
            boolean common = COMMON.contains(lower) || COMMON.contains(letters(password)) || lower.matches("(.{1,8})\\1+");
            String error = lower.codePointCount(0, lower.length()) < MIN_LENGTH ? "tiene que tener al menos " + MIN_LENGTH + " caracteres"
                    : common ? "es muy común y fácil de adivinar. Probá con una frase de varias palabras"
                    : null;
            if (error == null) {
                return true;
            }
            context.disableDefaultConstraintViolation();
            context.buildConstraintViolationWithTemplate(error).addConstraintViolation();
            return false;
        }

        /** Fails if the password is the name or the email of its owner, also with numbers or symbols around. */
        public static void rejectPersonal(String password, String name, String email) {
            String letters = password == null ? "" : letters(password);
            if (letters.isEmpty()) {
                return;
            }
            if (Stream.concat(Stream.of(name, email, email.split("@")[0]), Stream.of(name.split("\\s+")))
                    .anyMatch(own -> letters.equals(letters(own)))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La contraseña no puede ser tu nombre ni tu email. Probá con una frase de varias palabras");
            }
        }

        private static String letters(String text) {
            return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\P{L}", "").toLowerCase(Locale.ROOT);
        }

        private static Set<String> readCommon() {
            try {
                return new ClassPathResource("contrasenas-comunes.txt").getContentAsString(StandardCharsets.UTF_8)
                        .lines().collect(Collectors.toUnmodifiableSet());
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
    }
}
