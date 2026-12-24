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

import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNotEquals;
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
    }

    @Test
    void validTokenPassesSecurity() throws Exception {
        String email = userRepository.findAll().getFirst().getEmail();
        String token = jwtService.generateToken(Map.of(), email);

        int status = mvc.perform(delete("/api/v1/user/" + UUID.randomUUID()).header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getStatus();

        assertNotEquals(401, status);
        assertNotEquals(403, status);
    }
}
