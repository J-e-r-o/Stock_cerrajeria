package com.cerrajeriaps;

import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.UserRepository;
import jakarta.servlet.Filter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.initial-user.name=Test",
        "app.initial-user.email=api@test.local",
        "app.initial-user.password=test-password",
        "spring.datasource.url=jdbc:postgresql://localhost:5432/stock_test",
        "spring.datasource.username=postgres",
        "spring.datasource.password=postgres",
        "spring.datasource.driver-class-name=org.postgresql.Driver",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.show-sql=false"
})
class ApiIntegrationTests {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private ArticuloRepository articuloRepository;
    @Autowired
    private AlmacenRepository almacenRepository;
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
    void protectedEndpointsRequireAuthentication() throws Exception {
        mvc.perform(get("/api/v1/articulos"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginAndAuthenticatedStockAndMovementEndpointsWork() throws Exception {
        String token = login("api@test.local", "test-password");

        mvc.perform(get("/api/v1/articulos")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        Articulo articulo = new Articulo();
        articulo.setSku("API-" + System.nanoTime());
        articulo.setNombre("Artículo API");
        articulo.setStockMinimo(0);
        articulo = articuloRepository.saveAndFlush(articulo);

        Almacen almacen = new Almacen();
        almacen.setCodigo("API-" + System.nanoTime());
        almacen.setNombre("Almacén API");
        almacen = almacenRepository.saveAndFlush(almacen);

        mvc.perform(post("/api/v1/movimientos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipo":"entrada",
                                  "almacenDestinoId":%d,
                                  "lineas":[{"articuloId":%d,"cantidad":5}]
                                }
                                """.formatted(almacen.getId(), articulo.getId())))
                .andExpect(status().isCreated());

        mvc.perform(get("/api/v1/stock")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
    }

    @Test
    void createdUserIsListedAndCanLogIn() throws Exception {
        String token = login("api@test.local", "test-password");
        String email = "personal-" + System.nanoTime() + "@test.local";
        String body = """
                {"name":"Empleado","email":"%s","password":"clave-empleado"}
                """.formatted(email);

        createUser(token, body, 201);
        createUser(token, body, 400);
        createUser(token, "{\"name\":\"Sin clave\",\"email\":\"otro@test.local\",\"password\":\" \"}", 400);

        String users = mvc.perform(get("/api/v1/user").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertTrue(users.contains(email));
        assertFalse(users.contains("password"));

        login(email, "clave-empleado");
    }

    @Test
    void userChangesOnlyOwnNameAndPassword() throws Exception {
        String email = "ajustes-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Antes","email":"%s","password":"clave-vieja"}
                """.formatted(email), 201);
        String token = login(email, "clave-vieja");

        String updated = updateMe(token, "{\"name\":\"Despues\",\"email\":\"otro@test.local\"}", 200);
        assertTrue(updated.contains("Despues"));
        assertTrue(updated.contains(email));
        login(email, "clave-vieja");

        updateMe(token, "{\"name\":\" \"}", 400);
        updateMe(token, "{\"password\":\"clave-nueva\"}", 400);
        updateMe(token, "{\"password\":\"clave-nueva\",\"currentPassword\":\"otra\"}", 400);
        String newToken = tokenFrom(updateMe(token,
                "{\"password\":\"clave-nueva\",\"currentPassword\":\"clave-vieja\"}", 200));

        updateMe(token, "{\"name\":\"Sesion vieja\"}", 401);
        updateMe(newToken, "{\"name\":\"Sesion nueva\"}", 200);
        login(email, "clave-nueva");
    }

    @Test
    void onlyAdminModifiesOtherUsers() throws Exception {
        String admin = login("api@test.local", "test-password");
        String email = "comun-" + System.nanoTime() + "@test.local";
        createUser(admin, """
                {"name":"Comun","email":"%s","password":"clave","admin":true}
                """.formatted(email), 201);
        String token = login(email, "clave");
        String url = "/api/v1/user/" + userRepository.findByEmail(email).orElseThrow().getPublicId();

        for (String[] attempt : new String[][]{{token, "403", "403"}, {admin, "200", "204"}}) {
            mvc.perform(put(url).header("Authorization", "Bearer " + attempt[0])
                            .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Cambiado\"}"))
                    .andExpect(status().is(Integer.parseInt(attempt[1])));
            mvc.perform(delete(url).header("Authorization", "Bearer " + attempt[0]))
                    .andExpect(status().is(Integer.parseInt(attempt[2])));
        }
    }

    private String updateMe(String token, String body, int expectedStatus) throws Exception {
        return mvc.perform(put("/api/v1/user/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
    }

    private void createUser(String token, String body, int expectedStatus) throws Exception {
        mvc.perform(post("/api/v1/user/create")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus));
    }

    private String login(String email, String password) throws Exception {
        MvcResult login = mvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();

        return tokenFrom(login.getResponse().getContentAsString());
    }

    private String tokenFrom(String responseBody) {
        java.util.regex.Matcher tokenMatcher =
                java.util.regex.Pattern.compile("\"token\"\\s*:\\s*\"([^\"]+)\"")
                        .matcher(responseBody);
        if (!tokenMatcher.find()) {
            throw new AssertionError("La respuesta de login no contiene token: " + responseBody);
        }
        return tokenMatcher.group(1);
    }
}
