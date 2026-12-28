package com.cerrajeriaps;

import com.cerrajeriaps.entity.Almacen;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.messaging.converter.StringMessageConverter;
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

    private final WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
    private final BlockingQueue<String> received = new LinkedBlockingQueue<>();

    @AfterEach
    void tearDown() {
        client.stop();
    }

    @Test
    void movementNotifiesConnectedClients() throws Exception {
        String token = token();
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
