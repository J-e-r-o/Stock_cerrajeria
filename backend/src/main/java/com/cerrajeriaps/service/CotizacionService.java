package com.cerrajeriaps.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Keeps the pesos per dollar at what the BROU sells it for. */
@Service
@Slf4j
public class CotizacionService {
    // The whole name: "Dólar eBROU" is another row
    private static final Pattern FILA = Pattern.compile("class=\"moneda\">\\s*Dólar\\s*</p>(.*?)</tr>", Pattern.DOTALL);
    private static final Pattern VALOR = Pattern.compile("class=\"valor\">\\s*([\\d.]+,\\d+)\\s*</p>");

    private final String url;
    private final PriceFormulaService formulas;
    private final SimpMessagingTemplate messaging;
    private final RestTemplate http;

    public CotizacionService(@Value("${app.brou-url}") String url, PriceFormulaService formulas,
                             SimpMessagingTemplate messaging) {
        this.url = url;
        this.formulas = formulas;
        this.messaging = messaging;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.http = new RestTemplate(factory);
    }

    /** At startup and every half hour. If it fails, the last one stays. */
    @Scheduled(fixedDelay = 30, timeUnit = TimeUnit.MINUTES)
    public void actualizar() {
        try {
            formulas.saveCotizacion(venta(http.getForObject(url, String.class)));
            messaging.convertAndSend("/topic/stock", "changed");
        } catch (RuntimeException e) {
            log.warn("Could not get the dollar of the BROU, the last one stays: {}", e.toString());
        }
    }

    // shortcut: the BROU has no API, so this reads the table of its page. If they redesign it, change the patterns
    static BigDecimal venta(String html) {
        Matcher fila = FILA.matcher(html);
        if (!fila.find()) throw new IllegalStateException("The page has no row for the dollar");
        List<BigDecimal> valores = VALOR.matcher(fila.group(1)).results()
                .map(valor -> new BigDecimal(valor.group(1).replace(".", "").replace(',', '.'))).toList();
        // Compra, venta and the arbitrajes. The bank never sells for less than it buys: then the columns are others
        if (valores.size() != 4 || valores.get(0).signum() <= 0 || valores.get(1).compareTo(valores.get(0)) < 0) {
            throw new IllegalStateException("Unexpected values for the dollar: " + valores);
        }
        return valores.get(1).setScale(4, RoundingMode.HALF_UP);
    }
}
