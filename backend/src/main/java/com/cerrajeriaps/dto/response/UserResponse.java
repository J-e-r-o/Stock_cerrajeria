package com.cerrajeriaps.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {
    private UUID publicId;
    private String name;
    private String email;
    private String pendingEmail;
    private boolean google;
    private boolean admin;
}
