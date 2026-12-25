package com.cerrajeriaps.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class GoogleAccountRequest {
    /** Token that Google gives to the browser. Null disconnects the account. */
    private String credential;

    @NotBlank
    private String currentPassword;
}
