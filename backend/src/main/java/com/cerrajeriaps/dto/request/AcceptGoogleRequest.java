package com.cerrajeriaps.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class AcceptGoogleRequest {
    /** From the link of the invitation. */
    @NotBlank
    private String token;

    /** Token that Google gives to the browser. */
    @NotBlank
    private String credential;
}
