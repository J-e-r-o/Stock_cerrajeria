package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.entity.User;

public interface MailService {
    /** Fails when the mail cannot be sent. */
    void sendInvitation(User user);

    /** Sent in the background: the caller must not reveal whether the user exists. */
    void sendPasswordReset(User user);
}
