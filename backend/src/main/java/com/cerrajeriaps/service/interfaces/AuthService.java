package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.AcceptGoogleRequest;
import com.cerrajeriaps.dto.request.LoginRequest;
import com.cerrajeriaps.dto.request.ResetPasswordRequest;
import com.cerrajeriaps.dto.request.SetupRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.TokenResponse;
import jakarta.servlet.http.HttpServletRequest;

public interface AuthService {
    LoginResponse login(LoginRequest request, String ip);

    /** Only for users who connected that Google account before. */
    LoginResponse loginWithGoogle(String credential);

    TokenResponse verifyUser(HttpServletRequest request);

    void forgotPassword(String email);

    /** True when it is an invitation, which also accepts Google. Fails when the link expired or was already used. */
    boolean checkPasswordLink(String token);

    /** From the invitation: connects any Google account instead of choosing a password, and enters. */
    LoginResponse acceptWithGoogle(AcceptGoogleRequest request);

    void resetPassword(ResetPasswordRequest request);

    /** True while there are no users: the first one is created from the frontend. */
    boolean needsSetup();

    /** Sends the link that creates the first user. Fails when there are users, the code is wrong or the mail cannot be sent. */
    void requestSetup(SetupRequest request);

    /** From the link sent to the email of the first user, who does not exist until then. */
    void confirmSetup(String token);
}
