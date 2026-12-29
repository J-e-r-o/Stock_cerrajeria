package com.cerrajeriaps.exception;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(OutputCaptureExtension.class)
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/stock");

    @Test
    void aServerErrorIsLoggedWithItsCauseAndNotShown(CapturedOutput output) {
        var response = handler.handleGeneric(new IllegalStateException("disk full"), request);
        assertEquals(500, response.getStatusCode().value());
        assertFalse(response.getBody().toString().contains("disk full"));
        assertTrue(output.getAll().contains("GET /api/v1/stock"), output.getAll());
        assertTrue(output.getAll().contains("IllegalStateException: disk full"), output.getAll());

        handler.handleResponseStatusException(new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo guardar el usuario", new RuntimeException("table locked")), request);
        assertTrue(output.getAll().contains("table locked"), output.getAll());
    }

    @Test
    void whatTheClientDidWrongIsNotLogged(CapturedOutput output) {
        assertEquals(405, handler.handleGeneric(new HttpRequestMethodNotSupportedException("DELETE"), request).getStatusCode().value());
        handler.handleResponseStatusException(new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe"), request);
        assertFalse(output.getAll().contains("/api/v1/stock"), output.getAll());
    }
}
