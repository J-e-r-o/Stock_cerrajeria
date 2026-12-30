package com.cerrajeriaps;

import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.CotizacionService;
import com.cerrajeriaps.service.PriceFormulaService;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.messaging.converter.StringMessageConverter;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.client.RestClient;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import java.lang.reflect.Type;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.initial-user.name=Test",
        "app.initial-user.email=ws@test.local",
        "app.initial-user.password=test-password",
        "spring.datasource.url=jdbc:postgresql://localhost:5432/stock_test",
        "spring.datasource.username=postgres",
        "spring.datasource.password=postgres",
        "spring.flyway.clean-disabled=false",
        "spring.jpa.show-sql=false"
})
@Import(CleanDatabase.class)
class StockWebSocketIntegrationTests {

    @Value("${local.server.port}")
    private int port;
    @Autowired
    private JwtService jwtService;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private ArticuloRepository articuloRepository;
    @Autowired
    private AlmacenRepository almacenRepository;

    @Autowired
    private PriceFormulaService formulas;
    @Autowired
    private SimpMessagingTemplate messaging;

    private final WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
    private final BlockingQueue<String> received = new LinkedBlockingQueue<>();

    @AfterEach
    void tearDown() {
        client.stop();
    }

    @Test
    void movementNotifiesConnectedClients() throws Exception {
        String token = token();
        StompSession session = listen(token);

        Articulo articulo = new Articulo();
        articulo.setSku("WS-" + System.nanoTime());
        articulo.setNombre("Artículo");
        articulo = articuloRepository.save(articulo);
        Almacen almacen = new Almacen();
        almacen.setCodigo("WS-" + System.nanoTime());
        almacen.setNombre("Almacén");
        almacen = almacenRepository.save(almacen);
        RestClient.create("http://localhost:" + port).post().uri("/api/v1/movimientos")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"tipo":"entrada","almacenDestinoId":%d,"lineas":[{"articuloId":%d,"cantidad":5}]}
                        """.formatted(almacen.getId(), articulo.getId()))
                .retrieve().toBodilessEntity();

        assertEquals("changed", received.poll(5, TimeUnit.SECONDS));

        // A client cannot make up notices for the others
        session.send("/topic/stock", "fake");
        assertNull(received.poll(1, TimeUnit.SECONDS));
    }

    @Test
    void articlesFormulasAndDollarNotifyToo() throws Exception {
        String token = token();
        Articulo articulo = new Articulo();
        articulo.setSku("WS-" + System.nanoTime());
        articulo.setNombre("Artículo");
        articulo = articuloRepository.save(articulo);
        listen(token);

        put(token, "/api/v1/articulos/" + articulo.getId(), """
                {"sku":"%s","nombre":"Otro nombre","stockMinimo":3,"estado":"activo"}
                """.formatted(articulo.getSku()));
        assertEquals("changed", received.poll(5, TimeUnit.SECONDS));

        put(token, "/api/v1/configuracion/precios", """
                {"formulaTarjeta":"compra * 2","formulaEfectivo":"compra * 1.5"}
                """);
        assertEquals("changed", received.poll(5, TimeUnit.SECONDS));

        HttpServer brou = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        brou.createContext("/", exchange -> {
            String valor = "<p class=\"valor\">%s</p>";
            byte[] page = ("<p class=\"moneda\">Dólar</p>" + valor.formatted("40,40000") + valor.formatted("42,60000")
                    + valor.formatted("1,00000").repeat(2) + "</tr>").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "text/html;charset=UTF-8");
            exchange.sendResponseHeaders(200, page.length);
            exchange.getResponseBody().write(page);
            exchange.close();
        });
        brou.start();
        try {
            new CotizacionService("http://localhost:" + brou.getAddress().getPort(), formulas, messaging).actualizar();
        } finally {
            brou.stop(0);
        }
        assertEquals("changed", received.poll(5, TimeUnit.SECONDS));
    }

    @Test
    void connectionWithoutValidTokenIsRejected() {
        assertThrows(ExecutionException.class, () -> connect(null, null));
        assertThrows(ExecutionException.class, () -> connect("Bearer not-a-jwt", null));
    }

    @Test
    void otherOriginsAreRejected() {
        assertThrows(ExecutionException.class, () -> connect("Bearer " + token(), "http://evil.test"));
    }

    private String token() {
        return jwtService.generateToken(userRepository.findByEmail("ws@test.local").orElseThrow());
    }

    private void put(String token, String path, String body) {
        RestClient.create("http://localhost:" + port).put().uri(path)
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).body(body)
                .retrieve().toBodilessEntity();
    }

    private StompSession listen(String token) throws Exception {
        StompSession session = connect("Bearer " + token, null);
        session.subscribe("/topic/stock", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return String.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                received.add((String) payload);
            }
        });
        // The simple broker has no receipts for SUBSCRIBE
        Thread.sleep(300);
        return session;
    }

    private StompSession connect(String authorization, String origin) throws Exception {
        client.setMessageConverter(new StringMessageConverter());
        WebSocketHttpHeaders handshake = new WebSocketHttpHeaders();
        if (origin != null) {
            handshake.setOrigin(origin);
        }
        StompHeaders headers = new StompHeaders();
        if (authorization != null) {
            headers.add("Authorization", authorization);
        }
        return client.connectAsync("ws://localhost:" + port + "/ws", handshake, headers, new StompSessionHandlerAdapter() {
            @Override
            public void handleException(StompSession session, StompCommand command, StompHeaders frameHeaders,
                                        byte[] payload, Throwable exception) {
                fail(exception);
            }
        }).get(5, TimeUnit.SECONDS);
    }
}
