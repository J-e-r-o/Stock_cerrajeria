package com.cerrajeriaps.dto.request;

import jakarta.validation.constraints.Email;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.SuperBuilder;

@Data
@SuperBuilder
@NoArgsConstructor
public class UserRequest {
    private String name;

    private String password;

    /** Only for PUT /user/me, required to change the email or the password. */
    private String currentPassword;

    @Email
    private String email;
}
