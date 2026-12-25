package com.cerrajeriaps.service.interfaces;

public interface GoogleService {
    /** Public: the browser needs it to show the button. Empty when Google is not configured. */
    String clientId();

    /** Checks the token given by Google and returns the id of the account, which never changes (the email can). */
    String accountId(String credential);
}
