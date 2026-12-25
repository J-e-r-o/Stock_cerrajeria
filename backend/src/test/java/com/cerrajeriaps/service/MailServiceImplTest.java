package com.cerrajeriaps.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MailServiceImplTest {

    @Test
    void linksPointToTheFrontend() {
        assertEquals("http://localhost:3000", MailServiceImpl.publicUrl("localhost", 3000));
        assertEquals("http://192.168.0.10:3000", MailServiceImpl.publicUrl("192.168.0.10:3000", 3000));
        assertEquals("https://cerrajeria.com", MailServiceImpl.publicUrl("cerrajeria.com", 3000));
    }
}
