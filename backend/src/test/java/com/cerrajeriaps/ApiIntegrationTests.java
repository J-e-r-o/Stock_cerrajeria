package com.cerrajeriaps;

import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
        MvcResult login = mvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"api@test.local","password":"test-password"}
                                """))
                .andExpect(status().isOk())
                .andReturn();

        String responseBody = login.getResponse().getContentAsString();
        java.util.regex.Matcher tokenMatcher =
                java.util.regex.Pattern.compile("\"token\"\\s*:\\s*\"([^\"]+)\"")
                        .matcher(responseBody);
        if (!tokenMatcher.find()) {
            throw new AssertionError("La respuesta de login no contiene token: " + responseBody);
        }
        String token = tokenMatcher.group(1);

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
}
