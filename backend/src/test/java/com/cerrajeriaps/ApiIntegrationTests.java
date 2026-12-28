package com.cerrajeriaps;

import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.StockMensualRepository;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.CierreMensualService;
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
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.config.ScheduledTaskHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.nio.charset.StandardCharsets;

import java.time.LocalDate;
import java.util.List;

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
    @Autowired
    private StockMensualRepository stockMensualRepository;
    @Autowired
    private CierreMensualService cierreMensualService;
    @Autowired
    private ScheduledTaskHolder scheduledTasks;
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

    private String getBody(String authorization, String url) throws Exception {
        return mvc.perform(get(url).header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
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
        createUser(token, "{\"name\":\" \",\"email\":\"otro@test.local\"}", 400);

        String users = mvc.perform(get("/api/v1/user").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertTrue(users.contains(email));
        assertFalse(users.contains("password"));

        login(email, "clave-empleado");
    }

    @Test
    void userChangesOwnNameAndPassword() throws Exception {
        String email = "ajustes-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Antes","email":"%s","password":"clave-vieja"}
                """.formatted(email), 201);
        String token = login(email, "clave-vieja");

        assertTrue(updateMe(token, "{\"name\":\"Despues\"}", 200).contains("Despues"));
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
    void emailChangesOnlyWhenConfirmedAndCanBeCancelled() throws Exception {
        String email = "correo-" + System.nanoTime() + "@test.local";
        String newEmail = "nuevo-" + email;
        createUser(login("api@test.local", "test-password"), """
                {"name":"Ana","email":"%s","password":"clave"}
                """.formatted(email), 201);
        String session = login(email, "clave");
        String change = "{\"email\":\"%s\",\"currentPassword\":\"%s\"}";

        updateMe(session, "{\"email\":\"%s\"}".formatted(newEmail), 400);
        updateMe(session, change.formatted(newEmail, "otra"), 400);
        updateMe(session, change.formatted(email, "clave"), 400);
        updateMe(session, change.formatted("api@test.local", "clave"), 400);
        updateMe(session, change.formatted("no-es-un-email", "clave"), 400);

        // Cancelled from Ajustes: neither link does anything afterwards
        updateMe(session, change.formatted(newEmail, "clave"), 200);
        List<MimeMessage> mails = mails(2);
        assertEquals(newEmail, mails.get(0).getAllRecipients()[0].toString());
        assertEquals(email, mails.get(1).getAllRecipients()[0].toString());
        String confirm = linkToken(html(mails.get(0)), "confirmar-email");
        String cancel = linkToken(html(mails.get(1)), "cancelar-email");
        login(email, "clave");
        deleteUser(session, "/api/v1/user/me/email", 204);
        emailLink("confirm-email", confirm, 400);
        emailLink("cancel-email", cancel, 400);

        // Each link only does its own thing, and none of them is a session
        updateMe(session, change.formatted(newEmail, "clave"), 200);
        mails = mails(4);
        confirm = linkToken(html(mails.get(2)), "confirmar-email");
        cancel = linkToken(html(mails.get(3)), "cancelar-email");
        emailLink("confirm-email", cancel, 400);
        emailLink("cancel-email", confirm, 400);
        emailLink("confirm-email", session, 400);
        updateMe(confirm, "{\"name\":\"No es una sesion\"}", 401);
        resetPassword(confirm, "otra", 400);

        emailLink("confirm-email", confirm, 204);
        emailLink("confirm-email", confirm, 400);
        updateMe(session, "{\"name\":\"Sesion vieja\"}", 401);
        login(newEmail, "clave");

        // The previous address can still undo it
        emailLink("cancel-email", cancel, 204);
        emailLink("cancel-email", cancel, 400);
        login(email, "clave");
        failedLogin(newEmail, 400);
    }

    @Test
    void emailChangeIsNotKeptWhenItsMailFails() throws Exception {
        String email = "falla-" + System.nanoTime() + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Ana","email":"%s","password":"clave"}
                """.formatted(email), 201);
        doThrow(new MailSendException("down")).when(mailSender).send(any(MimeMessage.class));

        updateMe(login(email, "clave"), "{\"email\":\"nuevo-%s\",\"currentPassword\":\"clave\"}".formatted(email), 502);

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
        postAuth("check-link", "{\"token\":\"%s\"}".formatted(invitation), 204);
        resetPassword(invitation, "primera", 204);
        resetPassword(invitation, "otra-vez", 400);
        postAuth("check-link", "{\"token\":\"%s\"}".formatted(invitation), 400);
        String session = login(email, "primera");
        resetPassword(session, "con-sesion", 400);

        postAuth("forgot-password", "{\"email\":\"nadie@test.local\"}", 204);
        postAuth("forgot-password", "{\"email\":\"%s\"}".formatted(email), 204);
        resetPassword(linkToken(lastMail(2)), "segunda", 204);
        login(email, "segunda");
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

    private void postAuth(String path, String body, int expectedStatus) throws Exception {
        mvc.perform(post("/api/v1/auth/" + path).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().is(expectedStatus));
    }

    @Test
    void anyUserManagesTheOthers() throws Exception {
        String id = String.valueOf(System.nanoTime());
        String invited = "invitado-comun-" + id + "@test.local";
        String other = "otro-" + id + "@test.local";
        createUser(login("api@test.local", "test-password"), """
                {"name":"Invitado","email":"%s","password":"clave"}
                """.formatted(invited), 201);
        String token = login(invited, "clave");

        mvc.perform(get("/api/v1/user").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        createUser(token, "{\"name\":\"Otro\",\"email\":\"%s\",\"password\":\"x\"}".formatted(other), 201);
        String url = userUrl(other);
        updateUser(token, url, "{\"email\":\"api@test.local\"}", 400);
        updateUser(token, url, "{\"name\":\"Cambiado\"}", 200);
        // Neither the password of another user nor the own one without the current password
        updateUser(token, url, "{\"password\":\"robada\"}", 400);
        updateUser(token, userUrl(invited), "{\"password\":\"robada\"}", 400);
        login(other, "x");
        login(invited, "clave");
        deleteUser(token, url, 204);
        deleteUser(token, url, 404);
        updateUser(token, url, "{\"name\":\"Nadie\"}", 404);
    }

    @Test
    void userConnectsGoogleAndEntersWithIt() throws Exception {
        when(googleService.accountId("credencial-ana")).thenReturn("google-ana");
        String other = login("api@test.local", "test-password");
        String email = "google-" + System.nanoTime() + "@test.local";
        createUser(other, """
                {"name":"Ana","email":"%s","password":"clave"}
                """.formatted(email), 201);
        String before = login(email, "clave");
        String connect = "{\"credential\":\"credencial-ana\",\"currentPassword\":\"clave\"}";

        loginWithGoogle(400);
        updateGoogle(before, "{\"credential\":\"credencial-ana\"}", 400);
        updateGoogle(before, "{\"credential\":\"credencial-ana\",\"currentPassword\":\"mala\"}", 400);
        loginWithGoogle(400);
        String session = tokenFrom(updateGoogle(before, connect, 200));
        updateMe(before, "{\"name\":\"Sesion vieja\"}", 401);
        updateMe(session, "{\"name\":\"Ana G\"}", 200);
        String googleSession = tokenFrom(loginWithGoogle(200));
        login(email, "clave");

        // The same Google account cannot be used by two users
        updateGoogle(other, "{\"credential\":\"credencial-ana\",\"currentPassword\":\"test-password\"}", 409);

        // Another user disconnects it, which closes the sessions opened with Google
        deleteUser(other, userUrl(email) + "/google", 204);
        updateMe(googleSession, "{\"name\":\"Sesion vieja\"}", 401);
        loginWithGoogle(400);

        session = tokenFrom(updateGoogle(login(email, "clave"), connect, 200));
        updateGoogle(session, "{\"currentPassword\":\"clave\"}", 200);
        loginWithGoogle(400);
        login(email, "clave");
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
                {"name":"Intentos","email":"%s","password":"clave"}
                """.formatted(email), 201);

        for (String each : new String[]{email, "no-" + email}) {
            for (int i = 0; i < 10; i++) {
                assertTrue(failedLogin(each, 400).contains("Email o contraseña incorrectos"));
            }
            failedLogin(each, 429);
        }
        postAuth("login", "{\"email\":\"%s\",\"password\":\"clave\"}".formatted(email), 429);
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
