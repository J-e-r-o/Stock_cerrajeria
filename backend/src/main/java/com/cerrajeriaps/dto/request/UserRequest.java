package com.cerrajeriaps.dto.request;

import com.cerrajeriaps.validation.NewPassword;
import jakarta.validation.constraints.Email;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.SuperBuilder;

@Data
@SuperBuilder
@NoArgsConstructor
public class UserRequest {
    private String name;

    @NewPassword
    private String password;

    /** Of who sends it. Required to change an email, a password or who is an admin, and to create a user. */
    private String currentPassword;

    /** Instead of currentPassword, for a user without one: token that Google gives to the browser. */
    private String googleCredential;

    @Email
    private String email;

    /** Ignored in PUT /user/me: nobody changes their own. */
    private Boolean admin;
}
