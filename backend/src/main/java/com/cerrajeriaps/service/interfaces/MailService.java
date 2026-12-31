package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.entity.User;

public interface MailService {
    /** Fails when the mail cannot be sent. */
    void sendInvitation(User user);

    /** To the email of the first user, with the link that creates it. Fails when the mail cannot be sent. */
    void sendSetupConfirmation(User user, String token);

    /** To the new address, with the link that applies the change. Fails when the mail cannot be sent. */
    void sendEmailConfirmation(User user);

    /** To the current address, with the link that cancels the change. Fails when the mail cannot be sent. */
    void sendEmailChangeNotice(User user);

    /** To the address that an admin replaced. In the background: the change is made even if there is no mail. */
    void sendEmailChanged(User user, String previousEmail);

    /** Sent in the background: the caller must not reveal whether the user exists. */
    void sendPasswordReset(User user);
}
