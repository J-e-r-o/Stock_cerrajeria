package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.UuidGenerator;

import java.util.UUID;

@Entity
@Getter
@Setter
@Table(name = "users")
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @UuidGenerator
    @Column(name = "public_id", unique = true, nullable = false, updatable = false)
    private UUID publicId;

    @NotBlank(message = "Password is necessary")
    private String name;

    @NotBlank(message = "Password is necessary")
    private String password;

    @NotBlank(message = "Email is necessary")
    @Email(message = "Invalid email")
    @Column(name = "email", unique = true, nullable = false)
    private String email;

    /** Email asked for in Ajustes, until it is confirmed from the link sent to it. */
    @Column(name = "pending_email")
    private String pendingEmail;

    /** Id of the connected Google account. Null: only enters with the password. */
    @Column(name = "google_id", unique = true)
    private String googleId;

    /** Changes with the password and with the Google account, which closes the sessions opened before. */
    public String sessionKey() {
        return googleId == null ? password : password + googleId;
    }
}
