package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.ColumnDefault;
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

    private Integer salary;

    /** Can modify and delete other users. Set at startup, never from a request. */
    @ColumnDefault("false")
    @Column(nullable = false)
    private boolean admin;

    @NotBlank(message = "Email is necessary")
    @Email(message = "Invalid email")
    @Column(name = "email", unique = true, nullable = false)
    private String email;
}
