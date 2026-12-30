package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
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

    /** False: nobody knows the password, a random one. Enters only with Google, or has not accepted the invitation yet. */
    @Builder.Default
    @Column(name = "has_password", nullable = false)
    private boolean hasPassword = true;

    /** Can add, change and delete the other users. The rest of the system is the same for everybody. */
    @Column(nullable = false)
    private boolean admin;

    /** Wrong passwords in a row. Only UserRepository changes it, so saving an old copy of the user does not reset it. */
    @Column(name = "failed_passwords", nullable = false, updatable = false)
    private int failedPasswords;

    /** Limit of NIST SP 800-63B-4. From there, it has to be changed from the mail of "forgot password". */
    public boolean passwordBlocked() {
        return failedPasswords >= 100;
    }

    /** Changes with the password and with the Google account, which closes the sessions opened before. */
    public String sessionKey() {
        return googleId == null ? password : password + googleId;
    }
}
