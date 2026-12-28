package com.cerrajeriaps.dto.request;

import com.cerrajeriaps.validation.NewPassword;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class SetupRequest {
    /** From the link printed by the backend at startup: proves access to the server. */
    @NotBlank
    private String code;

    @NotBlank
    private String name;

    @NotBlank
    @Email
    private String email;

    @NotBlank
    @NewPassword
    private String password;
}
