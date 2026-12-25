package com.cerrajeriaps.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class PasswordLinkRequest {
    @NotBlank
    private String token;
}
