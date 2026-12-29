package com.cerrajeriaps.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CotizacionServiceTest {

    /** A row as in https://www.brou.com.uy/cotizaciones */
    private static String fila(String moneda, String... valores) {
        StringBuilder fila = new StringBuilder("<tr>\n<td><p class=\"moneda\">" + moneda + "</p></td>\n<td>&nbsp;&nbsp;</td>\n");
        for (String valor : valores) {
            fila.append("<td>\n<p class=\"valor\">\n\t\t").append(valor)
                    .append("\n\t</p>\n</td>\n<td><p class=\"valor1\"></p></td>\n");
        }
        return fila.append("</tr>\n").toString();
    }

    @Test
    void readsWhatTheBankSellsTheDollarFor() {
        String ebrou = fila("Dólar eBROU", "40,90000", "42,10000", "1,00000", "1,00000");
        String dolar = fila("Dólar", "40,40000", "42,60000", "1,00000", "1,00000");

        assertEquals(new BigDecimal("42.6000"), CotizacionService.venta(dolar + ebrou));
        assertEquals(new BigDecimal("42.6000"), CotizacionService.venta(ebrou + dolar));
        assertEquals(new BigDecimal("1042.6000"),
                CotizacionService.venta(fila("Dólar", "1.040,40000", "1.042,60000", "1,00000", "1,00000")));
    }

    @Test
    void rejectsAPageThatIsNotAsExpected() {
        for (String html : new String[]{
                "<html>En mantenimiento</html>",
                fila("Dólar eBROU", "40,90000", "42,10000", "1,00000", "1,00000"),
                fila("Dólar", "-", "-", "1,00000", "1,00000"),
                fila("Dólar", "0,00000", "0,00000", "1,00000", "1,00000"),
                fila("Dólar", "42,60000", "40,40000", "1,00000", "1,00000")}) {
            assertThrows(IllegalStateException.class, () -> CotizacionService.venta(html), html);
        }
    }
}
