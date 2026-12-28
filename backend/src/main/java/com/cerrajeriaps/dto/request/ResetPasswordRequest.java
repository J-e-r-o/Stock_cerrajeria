package com.cerrajeriaps.dto.request;

import com.cerrajeriaps.validation.NewPassword;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class ResetPasswordRequest {
    @NotBlank
    private String token;

    @NotBlank
    @NewPassword
    private String password;
}
