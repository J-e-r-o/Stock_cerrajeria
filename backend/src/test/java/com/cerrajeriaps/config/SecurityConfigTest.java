package com.cerrajeriaps.config;

import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.JwtService;
import jakarta.servlet.Filter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class SecurityConfigTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UserRepository userRepository;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context)
                .addFilters(context.getBean("springSecurityFilterChain", Filter.class))
                .build();
    }

    @Test
    void userEndpointsRequireToken() throws Exception {
        mvc.perform(post("/api/v1/user/create").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/user/" + UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidTokenIsUnauthorized() throws Exception {
        mvc.perform(delete("/api/v1/user/" + UUID.randomUUID()).header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/v1/user/" + UUID.randomUUID()).header("Authorization", "Bearer "))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void onlyTheFrontendIsAllowedInProd() {
        assertArrayEquals(new String[]{"https://cerrajeria.com"}, new SecurityConfig("cerrajeria.com", 3000, List.of()).allowedOrigins());
        assertArrayEquals(new String[]{"http://localhost:3000"}, new SecurityConfig("localhost", 3000, List.of()).allowedOrigins());
    }

    @Test
    void registerIsGone() throws Exception {
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginAndVerifyArePublic() throws Exception {
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@example.com\",\"password\":\"x\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/auth/verify"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/setup"))
                .andExpect(status().isOk());
        // Public, but closed once there are users
        mvc.perform(post("/api/v1/auth/setup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"x\",\"name\":\"X\",\"email\":\"x@example.com\",\"password\":\"una clave bien larga\"}"))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/v1/auth/confirm-setup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"token\":\"x\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void validTokenPassesSecurity() throws Exception {
        String token = jwtService.generateToken(userRepository.findAll().getFirst());

        mvc.perform(get("/api/v1/articulos").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }
}
