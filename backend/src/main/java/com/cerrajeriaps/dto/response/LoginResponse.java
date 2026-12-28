package com.cerrajeriaps.dto.response;

import jakarta.validation.constraints.Email;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class LoginResponse {
    private String token;

    @Email
    private String email;

    private String name;

    private String message;

    private boolean google;

    private boolean hasPassword;
}
