package com.cerrajeriaps;

import com.cerrajeriaps.controller.ImagenController;
import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Imagen;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.ImagenRepository;
import com.cerrajeriaps.repository.StockMensualRepository;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.CierreMensualService;
import com.cerrajeriaps.service.PriceFormulaService;
import com.cerrajeriaps.service.interfaces.GoogleService;
import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import jakarta.servlet.Filter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.initial-user.name=Test",
        "app.initial-user.email=api@test.local",
        "app.initial-user.password=test-password",
        "spring.mail.username=sistema@test.local",
        "app.web-url=web.test",
        "spring.datasource.url=jdbc:postgresql://localhost:5432/stock_test",
        "spring.datasource.username=postgres",
        "spring.datasource.password=postgres",
        "spring.datasource.driver-class-name=org.postgresql.Driver",
        "spring.flyway.clean-disabled=false",
        "spring.jpa.show-sql=false"
})
@Import(CleanDatabase.class)
class ApiIntegrationTests {

    @Autowired
    private WebApplicationContext context;
    @Autowired
    private ArticuloRepository articuloRepository;
    @Autowired
    private AlmacenRepository almacenRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private StockMensualRepository stockMensualRepository;
    @Autowired
    private CierreMensualService cierreMensualService;
    @Autowired
    private PriceFormulaService formulas;
    @Autowired
    private ScheduledTaskHolder scheduledTasks;
    @Autowired
    private ImagenController imagenController;
    @Autowired
    private ImagenRepository imagenRepository;
    @Autowired
    private JdbcTemplate jdbc;
    @MockitoBean
    private JavaMailSender mailSender;
    @MockitoBean
    private GoogleService googleService;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        when(mailSender.createMimeMessage()).thenAnswer(call -> new MimeMessage((Session) null));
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
    void ajusteToZeroSearchByWordsInactiveArticlesAndClosing() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String marca = "Z" + System.nanoTime();
        Articulo articulo = new Articulo();
        articulo.setSku(marca);
        articulo.setNombre("Candado " + marca + " 40mm");
        articulo = articuloRepository.saveAndFlush(articulo);
        Almacen almacen = new Almacen();
        almacen.setCodigo(marca);
        almacen.setNombre("Local");
        almacen = almacenRepository.saveAndFlush(almacen);

        String movimiento = "{\"tipo\":\"%s\",\"almacenOrigenId\":" + almacen.getId()
                + ",\"lineas\":[{\"articuloId\":" + articulo.getId() + ",\"cantidad\":%d}]}";
        mvc.perform(post("/api/v1/movimientos").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(movimiento.formatted("ajuste", 0)))
                .andExpect(status().isCreated());
        String error = mvc.perform(post("/api/v1/movimientos").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(movimiento.formatted("venta", 1)))
                .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(error.contains(articulo.getNombre() + " en Local: quedan 0"));

        assertTrue(getBody(token, "/api/v1/articulos?q=40 " + marca).contains(marca));
        assertFalse(getBody(token, "/api/v1/articulos?q=60mm " + marca).contains(marca));

        assertTrue(getBody(token, "/api/v1/reposicion").contains(marca));
        articulo.setEstado("inactivo");
        articuloRepository.saveAndFlush(articulo);
        assertFalse(getBody(token, "/api/v1/reposicion").contains(marca));
        assertFalse(getBody(token, "/api/v1/dashboard").contains(marca));

        mvc.perform(post("/api/v1/stock-mensual/cierre?periodo=2020-01-01&sobrescribir=true").header("Authorization", token))
                .andExpect(status().isBadRequest());
    }

    @Test
    void closedMonthIsListedOnce() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String mes = java.time.YearMonth.now(java.time.ZoneId.of("America/Montevideo")) + "-01";
        // Two warehouses: the month has several rows and still is one closing
        for (String codigo : java.util.List.of("A", "B")) {
            Almacen almacen = new Almacen();
            almacen.setCodigo("CIERRE-" + codigo + System.nanoTime());
            almacen.setNombre("Cierre " + codigo);
            almacen.setEstado("activo");
            almacenRepository.saveAndFlush(almacen);
        }
        Articulo articulo = new Articulo();
        articulo.setSku("CIERRE-" + System.nanoTime());
        articulo.setNombre("Articulo del cierre");
        articulo.setEstado("activo");
        articulo.setStockMinimo(0);
        articuloRepository.saveAndFlush(articulo);

        mvc.perform(post("/api/v1/stock-mensual/cierre?sobrescribir=true&periodo=" + mes).header("Authorization", token))
                .andExpect(status().isOk());
        String cierres = getBody(token, "/api/v1/stock-mensual/cierres");
        assertEquals(2, cierres.split("\"periodo\":\"" + mes, -1).length, cierres);
        // The list of movements starts from this moment. The current month is the first one
        String cerrado = cierres.replaceAll("(?s)^\\[\\{.*?\"cerrado\":\"([^\"]+)\".*", "$1");
        assertTrue(Duration.between(OffsetDateTime.parse(cerrado), OffsetDateTime.now()).abs().toMinutes() < 2, cierres);
    }

    @Test
    void scheduledClosingRunsOnlyOnItsDayAndKeepsAnExistingOne() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        Almacen almacen = new Almacen();
        almacen.setCodigo("PROG-" + System.nanoTime());
        almacen.setNombre("Programado");
        almacen.setEstado("activo");
        almacenRepository.saveAndFlush(almacen);
        Articulo articulo = new Articulo();
        articulo.setSku("PROG-" + System.nanoTime());
        articulo.setNombre("Articulo programado");
        articulo.setEstado("activo");
        articulo.setStockMinimo(0);
        articuloRepository.saveAndFlush(articulo);
        String url = "/api/v1/stock-mensual/programacion";
        LocalDate febrero = LocalDate.of(2024, 2, 1);

        cierreMensualService.cerrarProgramado(febrero.withDayOfMonth(29));
        assertTrue(stockMensualRepository.findById_Periodo(febrero).isEmpty(), "Nothing scheduled yet");

        mvc.perform(put(url).contentType(MediaType.APPLICATION_JSON).content("{\"dia\":31}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content("{\"dia\":32}"))
                .andExpect(status().isBadRequest());
        // Twice: the second one replaces the first
        for (int dia : List.of(5, 31)) {
            mvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content("{\"dia\":" + dia + "}"))
                    .andExpect(status().isOk());
        }
        assertTrue(getBody(token, url).contains("\"dia\":31"));

        cierreMensualService.cerrarProgramado(febrero.withDayOfMonth(28));
        assertTrue(stockMensualRepository.findById_Periodo(febrero).isEmpty(), "Not the last day");
        cierreMensualService.cerrarProgramado(febrero.withDayOfMonth(29));
        var cierre = stockMensualRepository.findById_Periodo(febrero);
        assertFalse(cierre.isEmpty());

        cierre.getFirst().setCantidad(7);
        stockMensualRepository.saveAndFlush(cierre.getFirst());
        cierreMensualService.cerrarProgramado(febrero.withDayOfMonth(29));
        assertEquals(7, stockMensualRepository.findById(cierre.getFirst().getId()).orElseThrow().getCantidad());

        mvc.perform(put(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content("{\"dia\":null}"))
                .andExpect(status().isOk());
        cierreMensualService.cerrarProgramado(LocalDate.of(2024, 3, 31));
        assertTrue(stockMensualRepository.findById_Periodo(LocalDate.of(2024, 3, 1)).isEmpty(), "No longer scheduled");

        assertTrue(scheduledTasks.getScheduledTasks().stream()
                .anyMatch(task -> task.toString().contains("CierreMensualService.cerrarProgramado")), "Spring runs it");
    }

    @Test
    void imageIsUploadedWithSessionAndSeenWithout() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

        mvc.perform(post("/api/v1/imagenes").contentType(MediaType.IMAGE_JPEG).content(jpeg))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/imagenes").header("Authorization", token)
                        .contentType(MediaType.IMAGE_JPEG).content("<svg onload=alert(1)>"))
                .andExpect(status().isBadRequest());
        byte[] pesada = java.util.Arrays.copyOf(jpeg, 1_000_001);
        mvc.perform(post("/api/v1/imagenes").header("Authorization", token)
                        .contentType(MediaType.IMAGE_JPEG).content(pesada))
                .andExpect(status().isContentTooLarge());

        String body = mvc.perform(post("/api/v1/imagenes").header("Authorization", token)
                        .contentType(MediaType.IMAGE_JPEG).content(jpeg))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String url = body.replaceAll(".*\"url\":\"([^\"]+)\".*", "$1");
        var response = mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse();
        org.junit.jupiter.api.Assertions.assertArrayEquals(jpeg, response.getContentAsByteArray());
        assertEquals("image/jpeg", response.getContentType());
        assertEquals("nosniff", response.getHeader("X-Content-Type-Options"));
    }

    @Test
    void onlyOldPhotosThatNoArticleUsesAreDeleted() {
        Imagen enUso = foto(8);
        Imagen reciente = foto(6);
        Imagen sinUso = foto(8);
        Articulo articulo = new Articulo();
        articulo.setSku("FOTO-" + System.nanoTime());
        articulo.setNombre("Con foto");
        articulo.setImagenUrl("https://web.test/api/v1/imagenes/" + enUso.getId());
        articuloRepository.saveAndFlush(articulo);

        imagenController.deleteUnused();

        assertTrue(imagenRepository.existsById(enUso.getId()));
        assertTrue(imagenRepository.existsById(reciente.getId()));
        assertFalse(imagenRepository.existsById(sinUso.getId()));
    }

    private Imagen foto(int dias) {
        Imagen imagen = new Imagen();
        imagen.setDatos(new byte[]{1});
        imagen = imagenRepository.saveAndFlush(imagen);
        jdbc.update("update imagen set creada = now() - make_interval(days => ?) where id = ?", dias, imagen.getId());
        return imagen;
    }

    @Test
    void newFormulaRecalculatesOnlyThePricesThatFollowedThePreviousOne() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String anteriores = getBody(token, "/api/v1/configuracion/precios");
        Articulo articulo = new Articulo();
        articulo.setSku("FORMULA-" + System.nanoTime());
        articulo.setNombre("Con fórmula");
        articulo.setUltimoPrecioCompra(new BigDecimal("100"));
        articulo.setPrecioVentaEfectivo(new BigDecimal("166.00"));
        articulo.setPrecioVentaTarjeta(new BigDecimal("250.00"));
        Long id = articuloRepository.saveAndFlush(articulo).getId();

        try {
            putFormulas(token, "{\"formulaTarjeta\":\"compra * 3\",\"formulaEfectivo\":\"compra * 2\"}", 200);
            articulo = articuloRepository.findById(id).orElseThrow();
            assertEquals(new BigDecimal("200.00"), articulo.getPrecioVentaEfectivo());
            assertEquals(new BigDecimal("250.00"), articulo.getPrecioVentaTarjeta(), "Set by hand");

            // Valid for a cost of 1, but negative for this one: nothing changes
            putFormulas(token, "{\"formulaTarjeta\":\"compra * 4\",\"formulaEfectivo\":\"50 - compra\"}", 400);
            assertTrue(getBody(token, "/api/v1/configuracion/precios").contains("compra * 3"));
            assertEquals(new BigDecimal("200.00"), articuloRepository.findById(id).orElseThrow().getPrecioVentaEfectivo());
        } finally {
            putFormulas(token, anteriores, 200);
        }
    }

    private void putFormulas(String token, String body, int status) throws Exception {
        mvc.perform(put("/api/v1/configuracion/precios").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(status));
    }

    @Test
    void purchaseInDollarsIsSavedInBothCurrencies() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        Articulo articulo = new Articulo();
        articulo.setSku("DOLAR-" + System.nanoTime());
        articulo.setNombre("Importado");
        articulo = articuloRepository.saveAndFlush(articulo);
        Almacen almacen = new Almacen();
        almacen.setCodigo("DOLAR-" + System.nanoTime());
        almacen.setNombre("Dólares");
        almacen = almacenRepository.saveAndFlush(almacen);
        String body = "{\"tipo\":\"%s\",\"%s\":" + almacen.getId() + ",\"cotizacionDolar\":%s,\"lineas\":[{\"articuloId\":"
                + articulo.getId() + ",\"cantidad\":2,\"precioUnitario\":10.55}]}";

        String respuesta = mvc.perform(post("/api/v1/movimientos").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(body.formatted("entrada", "almacenDestinoId", "40.1234")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertTrue(respuesta.contains("\"cotizacionDolar\":40.1234"), respuesta);
        assertTrue(respuesta.contains("\"precioDolares\":10.55"), respuesta);
        // 10.55 x 40.1234 = 423.30187
        assertTrue(respuesta.contains("\"precioUnitario\":423.30"), respuesta);
        assertEquals(new BigDecimal("423.30"),
                articuloRepository.findById(articulo.getId()).orElseThrow().getUltimoPrecioCompra());

        for (String invalido : List.of(body.formatted("venta", "almacenOrigenId", "40"),
                body.formatted("entrada", "almacenDestinoId", "0"))) {
            mvc.perform(post("/api/v1/movimientos").header("Authorization", token)
                            .contentType(MediaType.APPLICATION_JSON).content(invalido))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void onlyASaleKeepsHowItWasPaid() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        Articulo articulo = new Articulo();
        articulo.setSku("PAGO-" + System.nanoTime());
        articulo.setNombre("Llave");
        articulo = articuloRepository.saveAndFlush(articulo);
        Almacen almacen = new Almacen();
        almacen.setCodigo("PAGO-" + System.nanoTime());
        almacen.setNombre("Pagos");
        almacen = almacenRepository.saveAndFlush(almacen);
        String body = "{\"tipo\":\"%s\",\"%s\":" + almacen.getId() + "%s,\"lineas\":[{\"articuloId\":" + articulo.getId() + ",\"cantidad\":2}]}";
        String tarjeta = ",\"formaPago\":\"tarjeta\"";
        String url = "/api/v1/movimientos";

        postJson(token, url, body.formatted("entrada", "almacenDestinoId", tarjeta), 400);
        postJson(token, url, body.formatted("entrada", "almacenDestinoId", ""), 201);
        postJson(token, url, body.formatted("venta", "almacenOrigenId", ",\"formaPago\":\"cheque\""), 400);
        String venta = postJson(token, url, body.formatted("venta", "almacenOrigenId", tarjeta), 201);
        assertTrue(venta.contains("\"formaPago\":\"tarjeta\""), venta);
    }

    @Test
    void aWrongRequestIsNotAServerError() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String error = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(error.contains("\"error\":\"La solicitud no es válida\""), error);

        mvc.perform(get("/api/v1/movimientos/abc").header("Authorization", token)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/stock-mensual").header("Authorization", token)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/noexiste").header("Authorization", token)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/movimientos").header("Authorization", token)).andExpect(status().isMethodNotAllowed());
        mvc.perform(post("/api/v1/movimientos").header("Authorization", token).contentType(MediaType.TEXT_PLAIN).content("x"))
                .andExpect(status().isUnsupportedMediaType());
    }

    private String getBody(String authorization, String url) throws Exception {
        return mvc.perform(get(url).header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    @Test
    void createdUserIsListedAndCanLogIn() throws Exception {
        String token = login("api@test.local", "test-password");
        String email = "personal-" + System.nanoTime() + "@test.local";
        String body = """
                {"name":"Empleado","email":"%s","password":"clave-del-empleado"}
                """.formatted(email);

        createUser(token, body, 201);
        createUser(token, body, 400);
        createUser(token, "{\"name\":\" \",\"email\":\"otro@test.local\"}", 400);

        String users = mvc.perform(get("/api/v1/user").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertTrue(users.contains(email));
        assertFalse(users.contains("password"));

        login(email, "clave-del-empleado");
    }

    @Test
    void passwordsFollowTheNistRules() throws Exception {
        String token = login("api@test.local", "test-password");
        String user = "{\"name\":\"Ana Pérez\",\"email\":\"ana.debil@test.local\",\"password\":\"%s\"}";
        for (String rechazada : List.of(
                "catorce letras", "Contraseña 1234567", "1qaz2wsx3edc4rfv", "abcabcabcabcabc", "PasswordPassword",
                "Cerrajería 2026!!", "ana perez 12345", "Pérez1234567890", "ana.debil@test.local")) {
            createUser(token, user.formatted(rechazada), 400);
        }
        updateMe(token, "{\"password\":\"123456789012345\",\"currentPassword\":\"test-password\"}", 400);
        resetPassword("x", "contraseña", 400);
        assertTrue(userRepository.findByEmail("ana.debil@test.local").isEmpty());
        login("api@test.local", "test-password");

        // Any character, with no mix required. Each emoji counts as one: 14 are not enough
        createUser(token, user.formatted("🔑🚪🔒🪛🧰🔧🔩🚗🏠🌊🌞🍋🧉🐟"), 400);
        createUser(token, user.formatted("el mate está frío hoy"), 201);
        // The accents sent as separate characters are the same password
        login("ana.debil@test.local", java.text.Normalizer.normalize("el mate está frío hoy", java.text.Normalizer.Form.NFD));
    }

    @Test
    void passwordIsBlockedAfterAHundredFailuresUntilItIsChangedByMail() throws Exception {
        String email = "bloqueo-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"),
                "{\"name\":\"Teo\",\"email\":\"%s\",\"password\":\"una frase bien larga\"}".formatted(email), 201);
        String entrar = "{\"email\":\"" + email + "\",\"password\":\"%s\"}";
        String sesion = login(email, "una frase bien larga");

        // Entering starts the count again
        jdbc.update("update users set failed_passwords = 98 where email = ?", email);
        postAuth("login", entrar.formatted("equivocada"), 400);
        login(email, "una frase bien larga");
        assertEquals(0, userRepository.findByEmail(email).orElseThrow().getFailedPasswords());

        // The current password of Ajustes counts too, although its transaction is undone
        jdbc.update("update users set failed_passwords = 98 where email = ?", email);
        updateMe(sesion, "{\"password\":\"otra frase bien larga\",\"currentPassword\":\"equivocada\"}", 400);
        login(email, "una frase bien larga");
        jdbc.update("update users set failed_passwords = 99 where email = ?", email);
        updateMe(sesion, "{\"password\":\"otra frase bien larga\",\"currentPassword\":\"equivocada\"}", 400);
        postAuth("login", entrar.formatted("una frase bien larga"), 400);
        updateMe(sesion, "{\"password\":\"otra frase bien larga\",\"currentPassword\":\"una frase bien larga\"}", 400);

        postAuth("forgot-password", "{\"email\":\"%s\"}".formatted(email), 204);
        resetPassword(linkToken(lastMail(1)), "otra frase bien larga", 204);
        login(email, "otra frase bien larga");
    }

    @Test
    void movementKeepsWhoRegisteredItAfterTheUserIsDeleted() throws Exception {
        String admin = login("api@test.local", "test-password");
        String email = "vendedor-" + System.nanoTime() + "@test.local";
        createUser(admin, "{\"name\":\"Vendedor\",\"email\":\"%s\",\"password\":\"clave-larga-de-ana\"}".formatted(email), 201);
        Articulo articulo = new Articulo();
        articulo.setSku("QUIEN-" + System.nanoTime());
        articulo.setNombre("Artículo");
        articulo.setStockMinimo(0);
        articulo = articuloRepository.saveAndFlush(articulo);
        Almacen almacen = new Almacen();
        almacen.setCodigo("QUIEN-" + System.nanoTime());
        almacen.setNombre("Almacén");
        almacen = almacenRepository.saveAndFlush(almacen);

        // The one in the body is ignored: it comes from the session
        mvc.perform(post("/api/v1/movimientos")
                        .header("Authorization", "Bearer " + login(email, "clave-larga-de-ana"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"entrada","almacenDestinoId":%d,"usuarioEmail":"otro@test.local",
                                 "lineas":[{"articuloId":%d,"cantidad":1}]}
                                """.formatted(almacen.getId(), articulo.getId())))
                .andExpect(status().isCreated());
        deleteUser(admin, userUrl(email), 204);

        String movimientos = mvc.perform(get("/api/v1/movimientos").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(movimientos.contains("\"usuarioNombre\":\"Vendedor\""), movimientos);
        assertTrue(movimientos.contains("\"usuarioEmail\":\"" + email + "\""), movimientos);
    }

    @Test
    void movementsComeInPagesAndAreFiltered() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String url = "/api/v1/movimientos";
        String id = String.valueOf(System.nanoTime());
        String almacen = createdId(token, "/api/v1/almacenes", "{\"nombre\":\"PAG-A-%s\",\"estado\":\"activo\"}".formatted(id));
        String otro = createdId(token, "/api/v1/almacenes", "{\"nombre\":\"PAG-B-%s\",\"estado\":\"activo\"}".formatted(id));
        String proveedor = createdId(token, "/api/v1/proveedores", "{\"nombre\":\"PAG-%s\",\"plazoEntregaDias\":7,\"estado\":\"activo\"}".formatted(id));
        String categoria = createdId(token, "/api/v1/categorias", "{\"nombre\":\"PAG-%s\"}".formatted(id));
        String nuevo = "{\"sku\":\"PAG-%s-" + id + "\",\"nombre\":\"Candado\",\"stockMinimo\":0,\"estado\":\"activo\",\"almacenInicialId\":"
                + almacen + ",\"stockInicial\":0,\"proveedorIds\":[" + proveedor + "],\"categoriaIds\":[" + categoria + "]}";
        String articulo = createdId(token, "/api/v1/articulos", nuevo.formatted("A"));
        String segundo = createdId(token, "/api/v1/articulos", nuevo.formatted("B"));
        // 52 entradas, one each minute from 10:00 to 10:51, then a venta and a transferencia
        for (int minuto = 0; minuto < 52; minuto++) {
            postJson(token, url, """
                    {"tipo":"entrada","fecha":"2031-05-10T10:%02d:00-03:00","almacenDestinoId":%s,"lineas":[{"articuloId":%s,"proveedorId":%s,"cantidad":2},{"articuloId":%s,"cantidad":1}]}
                    """.formatted(minuto, almacen, articulo, proveedor, segundo), 201);
        }
        postJson(token, url, """
                {"tipo":"venta","fecha":"2031-05-11T10:00:00-03:00","almacenOrigenId":%s,"formaPago":"tarjeta","canal":"shopify","lineas":[{"articuloId":%s,"cantidad":1}]}
                """.formatted(almacen, articulo), 201);
        postJson(token, url, """
                {"tipo":"transferencia","fecha":"2031-05-12T10:00:00-03:00","almacenOrigenId":%s,"almacenDestinoId":%s,"lineas":[{"articuloId":%s,"cantidad":1}]}
                """.formatted(almacen, otro, segundo), 201);

        String propios = url + "?almacen=" + almacen;
        // The newest first, and none twice or missing between the pages
        String primera = getBody(token, propios);
        String segunda = getBody(token, propios + "&pagina=1");
        assertTrue(primera.endsWith("\"total\":54}"), primera);
        assertTrue(segunda.endsWith("\"total\":54}"), segunda);
        assertEquals(50, primera.split("\"fecha\"", -1).length - 1);
        assertEquals(4, segunda.split("\"fecha\"", -1).length - 1);
        assertTrue(primera.startsWith("{\"movimientos\":[{") && primera.indexOf("transferencia") < primera.indexOf("\"venta\""), primera);
        assertTrue(getBody(token, propios + "&pagina=2").startsWith("{\"movimientos\":[]"));
        // Each one with its own lines
        assertEquals(8, segunda.split("\"articuloId\"", -1).length - 1);

        String usuario = "&usuario=api@test.local";
        for (Map.Entry<String, Integer> caso : Map.ofEntries(
                Map.entry(propios + "&tipo=entrada" + usuario, 52), Map.entry(propios + "&usuario=nadie", 0),
                Map.entry(propios + "&formaPago=tarjeta", 1), Map.entry(propios + "&canal=shopify", 1), Map.entry(propios + "&canal=mostrador", 0),
                Map.entry(propios + "&cliente=999999999", 0), Map.entry(url + "?almacen=" + otro, 1),
                Map.entry(url + "?articulo=" + articulo, 53), Map.entry(url + "?articulo=" + articulo + "&articulo=" + segundo, 54),
                Map.entry(url + "?articulo=" + articulo + "&proveedor=" + proveedor, 52),
                // In the same line: that supplier brought the other product
                Map.entry(url + "?articulo=" + segundo + "&proveedor=" + proveedor, 0),
                // From is included and until is not
                Map.entry(propios + "&desde=2031-05-10T13:50:00.000Z&hasta=2031-05-11T13:00:00.000Z", 2)).entrySet()) {
            String respuesta = getBody(token, caso.getKey());
            assertTrue(respuesta.endsWith("\"total\":" + caso.getValue() + "}"), caso.getKey() + ": " + respuesta);
        }
        assertTrue(getBody(token, url + "/usuarios").contains("\"usuario\":\"api@test.local\""));
        for (String mal : List.of("pagina=-1", "desde=ayer", "almacen=x")) {
            mvc.perform(get(url + "?" + mal).header("Authorization", token)).andExpect(status().isBadRequest());
        }
    }

    @Test
    void userChangesOwnNameAndPassword() throws Exception {
        String email = "ajustes-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Antes","email":"%s","password":"clave-larga-vieja"}
                """.formatted(email), 201);
        String token = login(email, "clave-larga-vieja");

        String renamed = updateMe(token, "{\"name\":\"Despues\"}", 200);
        // Without a new token: a stolen session could renew itself forever
        assertTrue(renamed.contains("Despues") && renamed.contains("\"token\":null"), renamed);
        login(email, "clave-larga-vieja");

        updateMe(token, "{\"name\":\" \"}", 400);
        updateMe(token, "{\"password\":\"clave-larga-nueva\"}", 400);
        updateMe(token, "{\"password\":\"clave-larga-nueva\",\"currentPassword\":\"otra\"}", 400);
        String newToken = tokenFrom(updateMe(token,
                "{\"password\":\"clave-larga-nueva\",\"currentPassword\":\"clave-larga-vieja\"}", 200));

        updateMe(token, "{\"name\":\"Sesion vieja\"}", 401);
        updateMe(newToken, "{\"name\":\"Sesion nueva\"}", 200);
        login(email, "clave-larga-nueva");
    }

    @Test
    void emailChangesOnlyWhenConfirmedAndCanBeCancelled() throws Exception {
        String email = "correo-" + System.nanoTime() + "@test.local";
        String newEmail = "nuevo-" + email;
        createUser(login("api@test.local", "test-password"), """
                {"name":"Ana","email":"%s","password":"clave-larga-de-ana"}
                """.formatted(email), 201);
        String session = login(email, "clave-larga-de-ana");
        String change = "{\"email\":\"%s\",\"currentPassword\":\"%s\"}";

        updateMe(session, "{\"email\":\"%s\"}".formatted(newEmail), 400);
        updateMe(session, change.formatted(newEmail, "otra"), 400);
        updateMe(session, change.formatted(email, "clave-larga-de-ana"), 400);
        updateMe(session, change.formatted("api@test.local", "clave-larga-de-ana"), 400);
        updateMe(session, change.formatted("no-es-un-email", "clave-larga-de-ana"), 400);

        // Cancelled from Ajustes: neither link does anything afterwards
        updateMe(session, change.formatted(newEmail, "clave-larga-de-ana"), 200);
        List<MimeMessage> mails = mails(2);
        assertEquals(newEmail, mails.get(0).getAllRecipients()[0].toString());
        assertEquals(email, mails.get(1).getAllRecipients()[0].toString());
        String confirm = linkToken(html(mails.get(0)), "confirmar-email");
        String cancel = linkToken(html(mails.get(1)), "cancelar-email");
        login(email, "clave-larga-de-ana");
        deleteUser(session, "/api/v1/user/me/email", 204);
        emailLink("confirm-email", confirm, 400);
        emailLink("cancel-email", cancel, 400);

        // Each link only does its own thing, and none of them is a session
        updateMe(session, change.formatted(newEmail, "clave-larga-de-ana"), 200);
        mails = mails(4);
        confirm = linkToken(html(mails.get(2)), "confirmar-email");
        cancel = linkToken(html(mails.get(3)), "cancelar-email");
        emailLink("confirm-email", cancel, 400);
        emailLink("cancel-email", confirm, 400);
        emailLink("confirm-email", session, 400);
        updateMe(confirm, "{\"name\":\"No es una sesion\"}", 401);
        resetPassword(confirm, "otra-clave-larga", 400);

        emailLink("confirm-email", confirm, 204);
        emailLink("confirm-email", confirm, 400);
        updateMe(session, "{\"name\":\"Sesion vieja\"}", 401);
        login(newEmail, "clave-larga-de-ana");

        // The previous address can still undo it
        emailLink("cancel-email", cancel, 204);
        emailLink("cancel-email", cancel, 400);
        login(email, "clave-larga-de-ana");
        failedLogin(newEmail, 400);
    }

    @Test
    void emailChangeIsNotKeptWhenItsMailFails() throws Exception {
        String email = "falla-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Ana","email":"%s","password":"clave-larga-de-ana"}
                """.formatted(email), 201);
        doThrow(new MailSendException("down")).when(mailSender).send(any(MimeMessage.class));

        updateMe(login(email, "clave-larga-de-ana"), "{\"email\":\"nuevo-%s\",\"currentPassword\":\"clave-larga-de-ana\"}".formatted(email), 502);

        assertNull(userRepository.findByEmail(email).orElseThrow().getPendingEmail());
    }

    private void emailLink(String path, String token, int expectedStatus) throws Exception {
        postAuth(path, "{\"token\":\"%s\"}".formatted(token), expectedStatus);
    }

    @Test
    void invitedUserChoosesPasswordAndCanRecoverIt() throws Exception {
        String email = "invitado-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"),
                "{\"name\":\"Ana <b>\",\"email\":\"%s\"}".formatted(email), 201);

        String html = lastMail(1);
        assertTrue(html.contains("Ana &lt;b&gt;"));
        assertTrue(html.contains("#295073"));
        assertFalse(html.contains("{{"));
        String invitation = linkToken(html);
        updateMe(invitation, "{\"name\":\"No es una sesion\"}", 401);
        assertTrue(postAuth("check-link", "{\"token\":\"%s\"}".formatted(invitation), 200).contains("\"invitation\":true"));
        resetPassword(invitation, "primera-clave-larga", 204);
        resetPassword(invitation, "una clave por segunda vez", 400);
        postAuth("check-link", "{\"token\":\"%s\"}".formatted(invitation), 400);
        String session = login(email, "primera-clave-larga");
        resetPassword(session, "una clave con la sesion", 400);

        postAuth("forgot-password", "{\"email\":\"nadie@test.local\"}", 204);
        postAuth("forgot-password", "{\"email\":\"%s\"}".formatted(email), 204);
        // This other link only chooses a password
        String recovery = linkToken(lastMail(2));
        assertTrue(postAuth("check-link", "{\"token\":\"%s\"}".formatted(recovery), 200).contains("\"invitation\":false"));
        acceptGoogle(recovery, "credencial-recuperar", 400);
        resetPassword(recovery, "segunda-clave-larga", 204);
        login(email, "segunda-clave-larga");
        updateMe(session, "{\"name\":\"Sesion vieja\"}", 401);
    }

    @Test
    void userIsNotCreatedWhenInvitationFails() throws Exception {
        doThrow(new MailSendException("down")).when(mailSender).send(any(MimeMessage.class));
        String email = "sin-correo-" + System.nanoTime() + "@test.local";

        createUser(login("api@test.local", "test-password"),
                "{\"name\":\"Ana\",\"email\":\"%s\"}".formatted(email), 502);

        assertFalse(userRepository.existsByEmail(email));
    }

    /** HTML of the last mail, once the given number of mails was sent. */
    private String lastMail(int count) throws Exception {
        return html(mails(count).getLast());
    }

    private List<MimeMessage> mails(int count) throws Exception {
        ArgumentCaptor<MimeMessage> mail = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mailSender, timeout(5000).times(count)).send(mail.capture());
        for (MimeMessage message : mail.getAllValues()) {
            message.saveChanges();
        }
        return mail.getAllValues();
    }

    private static String html(Part part) throws Exception {
        if (part.isMimeType("text/html")) {
            return (String) part.getContent();
        }
        if (part.getContent() instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart child = multipart.getBodyPart(i);
                String html = html(child);
                if (html != null) {
                    return html;
                }
            }
        }
        return null;
    }

    private static String linkToken(String html) {
        return linkToken(html, "restablecer");
    }

    private static String linkToken(String html, String page) {
        String start = "href=\"https://web.test/" + page + "#";
        int from = html.indexOf(start) + start.length();
        return html.substring(from, html.indexOf('"', from));
    }

    private void resetPassword(String token, String password, int expectedStatus) throws Exception {
        postAuth("reset-password", "{\"token\":\"%s\",\"password\":\"%s\"}".formatted(token, password), expectedStatus);
    }

    private String postAuth(String path, String body, int expectedStatus) throws Exception {
        return mvc.perform(post("/api/v1/auth/" + path).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    private String acceptGoogle(String token, String credential, int expectedStatus) throws Exception {
        return postAuth("accept-google", "{\"token\":\"%s\",\"credential\":\"%s\"}".formatted(token, credential), expectedStatus);
    }

    @Test
    void invitedUserEntersWithGoogleAndHasNoPassword() throws Exception {
        when(googleService.accountId("credencial-luz")).thenReturn("google-luz");
        when(googleService.accountId("credencial-leo")).thenReturn("google-leo");
        String admin = login("api@test.local", "test-password");
        String luz = "luz-" + System.nanoTime() + "@test.local";
        String leo = "leo-" + System.nanoTime() + "@test.local";
        createUser(admin, "{\"name\":\"Luz\",\"email\":\"%s\"}".formatted(luz), 201);
        String invitation = linkToken(lastMail(1));

        acceptGoogle("no-es-un-enlace", "credencial-luz", 400);
        String accepted = acceptGoogle(invitation, "credencial-luz", 200);
        assertTrue(accepted.contains("\"google\":true") && accepted.contains("\"hasPassword\":false"), accepted);
        String session = tokenFrom(accepted);
        updateMe(session, "{\"name\":\"Luz G\"}", 200);
        postAuth("google", "{\"credential\":\"credencial-luz\"}", 200);
        // The link was spent, for both ways
        acceptGoogle(invitation, "credencial-luz", 400);
        resetPassword(invitation, "clave-larga-de-luz-1", 400);

        // Another invited user cannot take the same account, and can still accept with another one
        createUser(admin, "{\"name\":\"Leo\",\"email\":\"%s\"}".formatted(leo), 201);
        String otherInvitation = linkToken(lastMail(2));
        acceptGoogle(otherInvitation, "credencial-luz", 409);
        acceptGoogle(otherInvitation, "credencial-leo", 200);

        // Without a password, the connected Google account confirms who it is
        String password = "{\"password\":\"clave-larga-de-luz-1\",\"googleCredential\":\"%s\"}";
        updateMe(session, "{\"password\":\"clave-larga-de-luz-1\"}", 400);
        updateMe(session, "{\"password\":\"clave-larga-de-luz-1\",\"currentPassword\":\"cualquiera\"}", 400);
        updateMe(session, password.formatted("credencial-leo"), 400);
        updateMe(session, "{\"email\":\"nueva-%s\",\"googleCredential\":\"credencial-leo\"}".formatted(luz), 400);
        updateMe(session, "{\"email\":\"nueva-%s\",\"googleCredential\":\"credencial-luz\"}".formatted(luz), 200);
        // Disconnecting it would leave no way to enter
        updateGoogle(session, "{\"currentPassword\":\"cualquiera\"}", 400);

        String created = updateMe(session, password.formatted("credencial-luz"), 200);
        assertTrue(created.contains("\"hasPassword\":true"), created);
        session = tokenFrom(created);
        login(luz, "clave-larga-de-luz-1");
        // From then on, only the password confirms
        updateMe(session, "{\"password\":\"clave-larga-de-luz-2\",\"googleCredential\":\"credencial-luz\"}", 400);
        updateGoogle(session, "{\"currentPassword\":\"clave-larga-de-luz-1\"}", 200);
    }

    @Test
    void userWithoutPasswordRecoversAccessByMail() throws Exception {
        when(googleService.accountId("credencial-sol")).thenReturn("google-sol");
        String admin = login("api@test.local", "test-password");
        String email = "sol-" + System.nanoTime() + "@test.local";
        createUser(admin, "{\"name\":\"Sol\",\"email\":\"%s\"}".formatted(email), 201);
        String session = tokenFrom(acceptGoogle(linkToken(lastMail(1)), "credencial-sol", 200));

        deleteUser(admin, userUrl(email) + "/google", 204);
        updateMe(session, "{\"name\":\"Sesion vieja\"}", 401);
        postAuth("google", "{\"credential\":\"credencial-sol\"}", 400);

        postAuth("forgot-password", "{\"email\":\"%s\"}".formatted(email), 204);
        resetPassword(linkToken(lastMail(2)), "clave-larga-de-sol-1", 204);
        login(email, "clave-larga-de-sol-1");
    }

    @Test
    void onlyAdminsManageTheOthers() throws Exception {
        String id = String.valueOf(System.nanoTime());
        String staff = "personal-" + id + "@test.local";
        String other = "otro-" + id + "@test.local";
        String first = login("api@test.local", "test-password");
        createUser(first, "{\"name\":\"Personal\",\"email\":\"%s\",\"password\":\"clave-larga-de-ana\"}".formatted(staff), 201);
        String token = login(staff, "clave-larga-de-ana");
        String create = "{\"name\":\"Otro\",\"email\":\"%s\",\"password\":\"clave-larga-de-otro\",\"admin\":true,\"currentPassword\":\"clave-larga-de-ana\"}".formatted(other);

        // Staff sees the list and changes its own data, and nothing else
        assertTrue(getBody("Bearer " + token, "/api/v1/user").contains(staff));
        createUser(token, create, 403);
        updateUser(token, userUrl("api@test.local"), "{\"email\":\"robado@test.local\"}", 403);
        updateUser(token, userUrl(staff), "{\"admin\":true}", 403);
        deleteUser(token, userUrl("api@test.local"), 403);
        deleteUser(token, userUrl("api@test.local") + "/google", 403);
        updateMe(token, "{\"name\":\"Ana\",\"admin\":true}", 200);
        assertFalse(userRepository.findByEmail(staff).orElseThrow().isAdmin());

        // With the same session: it is read in every request
        updateUser(first, userUrl(staff), "{\"admin\":true}", 400);
        updateUser(first, userUrl(staff), "{\"admin\":true,\"currentPassword\":\"mala\"}", 400);
        assertFalse(userRepository.findByEmail(staff).orElseThrow().isAdmin());
        updateUser(first, userUrl(staff), "{\"admin\":true,\"currentPassword\":\"test-password\"}", 200);
        createUser(token, create.replace("clave-larga-de-ana", "mala"), 400);
        createUser(token, create, 201);
        assertTrue(userRepository.findByEmail(other).orElseThrow().isAdmin());
        String url = userUrl(other);
        updateUser(token, url, "{\"email\":\"api@test.local\",\"currentPassword\":\"clave-larga-de-ana\"}", 400);
        updateUser(token, url, "{\"name\":\"Cambiado\"}", 200);
        assertTrue(userRepository.findByEmail(other).orElseThrow().isAdmin());
        // Neither the password of another user nor the own one without the current password
        updateUser(token, url, "{\"password\":\"clave-larga-robada\"}", 400);
        updateUser(token, userUrl(staff), "{\"password\":\"clave-larga-robada\"}", 400);
        login(other, "clave-larga-de-otro");
        login(staff, "clave-larga-de-ana");
        deleteUser(token, url, 204);
        deleteUser(token, url, 404);
        updateUser(token, url, "{\"name\":\"Nadie\"}", 404);

        updateUser(token, userUrl(staff), "{\"admin\":false}", 409);
        updateUser(first, userUrl(staff), "{\"admin\":false,\"currentPassword\":\"test-password\"}", 200);
        createUser(token, create, 403);
    }

    @Test
    void adminConfirmsToChangeAnEmailAndThePreviousOneIsTold() throws Exception {
        String email = "aviso-" + System.nanoTime() + "@test.local";
        String admin = login("api@test.local", "test-password");
        createUser(admin, "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"clave-larga-de-ana\"}".formatted(email), 201);
        String change = "{\"email\":\"%s\"%s}";

        updateUser(admin, userUrl(email), change.formatted("nuevo-" + email, ""), 400);
        // Nor its own, which would skip Ajustes
        updateUser(admin, userUrl("api@test.local"), change.formatted("robado@test.local", ""), 400);
        assertTrue(userRepository.existsByEmail(email) && userRepository.existsByEmail("api@test.local"));

        updateUser(admin, userUrl(email), change.formatted("nuevo-" + email, ",\"currentPassword\":\"test-password\""), 200);
        login("nuevo-" + email, "clave-larga-de-ana");
        MimeMessage mail = mails(1).getFirst();
        assertEquals(email, mail.getAllRecipients()[0].toString());
        assertFalse(html(mail).contains("nuevo-") || html(mail).contains("{{"));
    }

    @Test
    void onlyAdminsAndItsOwnerSeeAPendingEmail() throws Exception {
        String id = System.nanoTime() + "@test.local";
        String admin = login("api@test.local", "test-password");
        for (String name : List.of("uno-", "dos-")) {
            createUser(admin, "{\"name\":\"Ana\",\"email\":\"%s\",\"password\":\"clave-larga-de-ana\"}".formatted(name + id), 201);
        }
        String owner = login("uno-" + id, "clave-larga-de-ana");
        updateMe(owner, "{\"email\":\"pendiente-%s\",\"currentPassword\":\"clave-larga-de-ana\"}".formatted(id), 200);

        assertTrue(getBody("Bearer " + owner, "/api/v1/user").contains("pendiente-" + id));
        assertTrue(getBody("Bearer " + admin, "/api/v1/user").contains("pendiente-" + id));
        assertFalse(getBody("Bearer " + login("dos-" + id, "clave-larga-de-ana"), "/api/v1/user").contains("pendiente-" + id));
    }

    @Test
    void imageAddressesAndFormulasAreChecked() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String articulo = "{\"sku\":\"IMG-" + System.nanoTime() + "-%s\",\"nombre\":\"X\",\"stockMinimo\":0,\"estado\":\"activo\",\"stockInicial\":0,\"imagenUrl\":\"%s\"}";
        for (String mala : List.of("javascript:x", "data:image/png;base64,AA", "//otro.test/a.png", "/api/v1/user", "https://a b")) {
            String error = postJson(token, "/api/v1/articulos", articulo.formatted("M", mala), 400);
            assertTrue(error.contains("imagenUrl"), error);
        }
        String larga = "compra" + " + 1".repeat(70);
        putFormulas(token, "{\"formulaTarjeta\":\"" + larga + "\",\"formulaEfectivo\":\"compra\"}", 400);
    }

    @Test
    void userConnectsGoogleAndEntersWithIt() throws Exception {
        when(googleService.accountId("credencial-ana")).thenReturn("google-ana");
        String other = login("api@test.local", "test-password");
        String email = "google-" + System.nanoTime() + "@test.local";
        createUser(other, """
                {"name":"Ana","email":"%s","password":"clave-larga-de-ana"}
                """.formatted(email), 201);
        String before = login(email, "clave-larga-de-ana");
        String connect = "{\"credential\":\"credencial-ana\",\"currentPassword\":\"clave-larga-de-ana\"}";

        loginWithGoogle(400);
        updateGoogle(before, "{\"credential\":\"credencial-ana\"}", 400);
        updateGoogle(before, "{\"credential\":\"credencial-ana\",\"currentPassword\":\"mala\"}", 400);
        loginWithGoogle(400);
        String session = tokenFrom(updateGoogle(before, connect, 200));
        updateMe(before, "{\"name\":\"Sesion vieja\"}", 401);
        updateMe(session, "{\"name\":\"Ana G\"}", 200);
        String googleSession = tokenFrom(loginWithGoogle(200));
        login(email, "clave-larga-de-ana");

        // The same Google account cannot be used by two users
        updateGoogle(other, "{\"credential\":\"credencial-ana\",\"currentPassword\":\"test-password\"}", 409);

        // Another user disconnects it, which closes the sessions opened with Google
        deleteUser(other, userUrl(email) + "/google", 204);
        updateMe(googleSession, "{\"name\":\"Sesion vieja\"}", 401);
        loginWithGoogle(400);

        session = tokenFrom(updateGoogle(login(email, "clave-larga-de-ana"), connect, 200));
        updateGoogle(session, "{\"currentPassword\":\"clave-larga-de-ana\"}", 200);
        loginWithGoogle(400);
        login(email, "clave-larga-de-ana");
    }

    private String loginWithGoogle(int expectedStatus) throws Exception {
        return mvc.perform(post("/api/v1/auth/google").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"credential\":\"credencial-ana\"}"))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
    }

    private String updateGoogle(String token, String body, int expectedStatus) throws Exception {
        return mvc.perform(put("/api/v1/user/me/google").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void userCannotDeleteItself() throws Exception {
        deleteUser(login("api@test.local", "test-password"), userUrl("api@test.local"), 409);
        assertTrue(userRepository.existsByEmail("api@test.local"));
    }

    @Test
    void loginDoesNotRevealAccountsAndLimitsAttempts() throws Exception {
        String email = "intentos-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Intentos","email":"%s","password":"clave-larga-de-ana"}
                """.formatted(email), 201);

        for (String each : new String[]{email, "no-" + email}) {
            for (int i = 0; i < 10; i++) {
                assertTrue(failedLogin(each, 400).contains("Email o contraseña incorrectos"));
            }
            failedLogin(each, 429);
        }
        postAuth("login", "{\"email\":\"%s\",\"password\":\"clave-larga-de-ana\"}".formatted(email), 429);
        // Who fails does not block the login from another place
        mvc.perform(post("/api/v1/auth/login").with(request -> { request.setRemoteAddr("203.0.113.7"); return request; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"clave-larga-de-ana\"}".formatted(email)))
                .andExpect(status().isOk());
        login("api@test.local", "test-password");
    }

    private String failedLogin(String email, int expectedStatus) throws Exception {
        return mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"mala\"}".formatted(email)))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    private String userUrl(String email) {
        return "/api/v1/user/" + userRepository.findByEmail(email).orElseThrow().getPublicId();
    }

    private void updateUser(String token, String url, String body, int expectedStatus) throws Exception {
        mvc.perform(put(url).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus));
    }

    private void deleteUser(String token, String url, int expectedStatus) throws Exception {
        mvc.perform(delete(url).header("Authorization", "Bearer " + token))
                .andExpect(status().is(expectedStatus));
    }

    private String updateMe(String token, String body, int expectedStatus) throws Exception {
        return mvc.perform(put("/api/v1/user/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
    }

    /** Confirms with the password of api@test.local, unless the body has another one. */
    private void createUser(String token, String body, int expectedStatus) throws Exception {
        if (!body.contains("currentPassword")) {
            body = body.replaceFirst("\\{", "{\"currentPassword\":\"test-password\",");
        }
        mvc.perform(post("/api/v1/user/create")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(expectedStatus));
    }

    @Test
    void anArticleInDollarsKeepsItsPricesInDollarsAndIsValuedInPesos() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        Almacen almacen = new Almacen();
        almacen.setCodigo("US-" + System.nanoTime());
        almacen.setNombre("Importados");
        almacen = almacenRepository.saveAndFlush(almacen);
        String proveedor = saveContact(post("/api/v1/proveedores"), token.substring(7), "", 201).replaceAll(".*\"id\":(\\d+).*", "$1");
        String articulo = "{\"sku\":\"US-%s\",\"nombre\":\"Importado\",\"stockMinimo\":0,\"estado\":\"activo\",\"ultimoPrecioCompra\":10,"
                .formatted(System.nanoTime()) + "\"moneda\":\"%s\",\"stockInicial\":3,\"almacenInicialId\":" + almacen.getId()
                + ",\"proveedorIds\":[" + proveedor + "]}";
        String config = "{\"formulaTarjeta\":\"compra * 3\",\"formulaEfectivo\":\"compra * 2\"%s}";
        String anteriores = getBody(token, "/api/v1/configuracion/precios");
        jdbc.update("delete from configuracion where clave = 'precios.cotizacion.dolar'");

        try {
            putFormulas(token, config.formatted(""), 200);
            postJson(token, "/api/v1/articulos", articulo.formatted("dolares"), 400);
            postJson(token, "/api/v1/articulos", articulo.formatted("euros"), 400);
            formulas.saveCotizacion(new BigDecimal("40.5"));
            // It comes from the BROU: saving the formulas does not change it
            putFormulas(token, config.formatted(",\"cotizacionDolar\":99"), 200);
            String guardada = getBody(token, "/api/v1/configuracion/precios");
            assertTrue(guardada.contains("\"cotizacionDolar\":40.5"), guardada);
            assertTrue(guardada.contains("\"cotizacionActualizada\":\"20"), guardada);

            BigDecimal antes = valorStock(token);
            String creado = postJson(token, "/api/v1/articulos", articulo.formatted("dolares"), 201);
            assertTrue(creado.contains("\"moneda\":\"dolares\""), creado);
            Long id = Long.valueOf(creado.replaceAll(".*\"id\":(\\d+).*", "$1"));
            assertEquals(new BigDecimal("20.00"), articuloRepository.findById(id).orElseThrow().getPrecioVentaEfectivo());
            // 3 x US$ 10 x 40.5
            assertEquals(0, new BigDecimal("1215").compareTo(valorStock(token).subtract(antes)));

            String entrada = "{\"tipo\":\"entrada\",\"almacenDestinoId\":" + almacen.getId()
                    + "%s,\"lineas\":[{\"articuloId\":" + id + ",\"cantidad\":1,\"precioUnitario\":%s}]}";
            postJson(token, "/api/v1/movimientos", entrada.formatted("", "810"), 201);
            assertEquals(new BigDecimal("20.00"), articuloRepository.findById(id).orElseThrow().getUltimoPrecioCompra(), "Paid in pesos");
            postJson(token, "/api/v1/movimientos", entrada.formatted(",\"cotizacionDolar\":45", "30"), 201);
            Articulo guardado = articuloRepository.findById(id).orElseThrow();
            assertEquals(new BigDecimal("30.00"), guardado.getUltimoPrecioCompra(), "Paid in dollars");
            assertEquals(new BigDecimal("60.00"), guardado.getPrecioVentaEfectivo());
        } finally {
            putFormulas(token, anteriores, 200);
        }
    }

    private BigDecimal valorStock(String token) throws Exception {
        return new BigDecimal(getBody(token, "/api/v1/dashboard").replaceAll("(?s).*\"valorStock\":([0-9.]+).*", "$1"));
    }

    private String postJson(String token, String url, String body, int expectedStatus) throws Exception {
        return mvc.perform(post(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    @Test
    void warehousesAndCategoriesDoNotNeedACode() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        // Twice: without a code they do not clash
        for (int i = 0; i < 2; i++) {
            postJson(token, "/api/v1/almacenes", "{\"nombre\":\"Sin código\",\"estado\":\"activo\"}", 201);
            postJson(token, "/api/v1/categorias", "{\"nombre\":\"Sin código\"}", 201);
        }
        String conCodigo = "{\"codigo\":\"COD-%d\",\"nombre\":\"Con código\"}".formatted(System.nanoTime());
        postJson(token, "/api/v1/categorias", conCodigo, 201);
        postJson(token, "/api/v1/categorias", conCodigo, 409);
    }

    @Test
    void suppliersAndClientsKeepSeveralPhones() throws Exception {
        String token = login("api@test.local", "test-password");
        for (String url : List.of("/api/v1/proveedores", "/api/v1/clientes")) {
            // Without the field, as datos-prueba.sh sends it
            String created = saveContact(post(url), token, "", 201);
            assertTrue(created.contains("\"telefonos\":[]"), created);
            url += "/" + created.replaceAll(".*\"id\":(\\d+).*", "$1");

            String phones = "\"telefonos\":[\"+59891022933\",\"+5491143215678\"]";
            saveContact(put(url), token, "," + phones, 200);
            saveContact(put(url), token, "", 200);
            saveContact(put(url), token, ",\"telefonos\":[\"091 022 933\"]", 400);
            String saved = getBody("Bearer " + token, url);
            assertTrue(saved.contains(phones), saved);

            String empty = saveContact(put(url), token, ",\"telefonos\":[]", 200);
            assertTrue(empty.contains("\"telefonos\":[]"), empty);
        }
    }

    @Test
    void anArticleIsDeletedUnlessTheHistoryNeedsItAndThenItIsArchived() throws Exception {
        String token = "Bearer " + login("api@test.local", "test-password");
        String marca = "DEL" + System.nanoTime();
        String almacen = createdId(token, "/api/v1/almacenes", "{\"nombre\":\"%s\",\"estado\":\"activo\"}".formatted(marca));
        String proveedor = createdId(token, "/api/v1/proveedores",
                "{\"nombre\":\"%s\",\"plazoEntregaDias\":7,\"estado\":\"activo\"}".formatted(marca));
        String categoria = createdId(token, "/api/v1/categorias", "{\"nombre\":\"%s\"}".formatted(marca));
        String articulo = "{\"sku\":\"" + marca + "-%d\",\"nombre\":\"Candado\",\"stockMinimo\":0,\"estado\":\"activo\",\"almacenInicialId\":"
                + almacen + ",\"stockInicial\":%d,\"proveedorIds\":[" + proveedor + "],\"categoriaIds\":[" + categoria + "]}";
        String url = "/api/v1/articulos/";
        String nuevo = createdId(token, "/api/v1/articulos", articulo.formatted(1, 4));
        String cerradoEnCero = createdId(token, "/api/v1/articulos", articulo.formatted(2, 0));
        String cerradoConStock = createdId(token, "/api/v1/articulos", articulo.formatted(3, 4));
        String movido = createdId(token, "/api/v1/articulos", articulo.formatted(4, 4));
        jdbc.update("insert into stock_mensual (almacen_id, articulo_id, periodo, cantidad, valor) values (?, ?, '2020-01-01', 0, 0), (?, ?, '2020-01-01', 4, 0)",
                Long.valueOf(almacen), Long.valueOf(cerradoEnCero), Long.valueOf(almacen), Long.valueOf(cerradoConStock));
        mvc.perform(post("/api/v1/movimientos").header("Authorization", token).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"venta\",\"almacenOrigenId\":%s,\"lineas\":[{\"articuloId\":%s,\"cantidad\":1}]}".formatted(almacen, movido)))
                .andExpect(status().isCreated());

        for (String id : List.of(nuevo, cerradoEnCero)) {
            mvc.perform(delete(url + id).header("Authorization", token)).andExpect(status().isNoContent());
            mvc.perform(get(url + id).header("Authorization", token)).andExpect(status().isNotFound());
            for (String tabla : List.of("stock", "stock_mensual", "articulo_categoria", "articulo_proveedor")) {
                assertEquals(0, jdbc.queryForObject("select count(*) from " + tabla + " where articulo_id = ?", Integer.class, Long.valueOf(id)), tabla);
            }
        }
        for (String id : List.of(cerradoConStock, movido)) {
            String respuesta = mvc.perform(delete(url + id).header("Authorization", token))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            assertTrue(respuesta.contains("\"estado\":\"inactivo\""), respuesta);
            assertTrue(getBody(token, url + id).contains("\"estado\":\"inactivo\""));
            assertEquals(1, jdbc.queryForObject("select count(*) from stock where articulo_id = ?", Integer.class, Long.valueOf(id)));
        }
        mvc.perform(delete(url + nuevo).header("Authorization", token)).andExpect(status().isNotFound());
    }

    private String createdId(String token, String url, String body) throws Exception {
        return mvc.perform(post(url).header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString().replaceAll(".*\"id\":(\\d+).*", "$1");
    }

    /** plazoEntregaDias is only of the suppliers: the clients ignore it */
    private String saveContact(MockHttpServletRequestBuilder request, String token, String extra, int expectedStatus) throws Exception {
        return mvc.perform(request.header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Yale\",\"plazoEntregaDias\":7,\"estado\":\"activo\"" + extra + "}"))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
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
