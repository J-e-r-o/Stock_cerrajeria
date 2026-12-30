package com.cerrajeriaps.service;

import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Configuracion;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.ConfiguracionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.Optional;

@Service
public class PriceFormulaService {
    public static final String TARJETA_KEY = "precios.formula.tarjeta";
    public static final String EFECTIVO_KEY = "precios.formula.efectivo";
    public static final String COTIZACION_KEY = "precios.cotizacion.dolar";
    public static final String ACTUALIZADA_KEY = "precios.cotizacion.actualizada";
    public static final String TARJETA_DEFAULT = "precioCompra * 1.22 * 1.66 * 1.1";
    public static final String EFECTIVO_DEFAULT = "precioCompra * 1.66";

    private final ConfiguracionRepository repository;
    private final ArticuloRepository articuloRepository;

    public PriceFormulaService(ConfiguracionRepository repository, ArticuloRepository articuloRepository) {
        this.repository = repository;
        this.articuloRepository = articuloRepository;
    }

    public String formulaTarjeta() {
        return repository.findById(TARJETA_KEY).map(Configuracion::getValor).orElse(TARJETA_DEFAULT);
    }

    public String formulaEfectivo() {
        return repository.findById(EFECTIVO_KEY).map(Configuracion::getValor).orElse(EFECTIVO_DEFAULT);
    }

    /** Pesos per dollar, for the articles in dollars */
    public Optional<BigDecimal> cotizacionDolar() {
        return repository.findById(COTIZACION_KEY).map(Configuracion::getValor).map(BigDecimal::new);
    }

    /** When the BROU last gave it. Empty for one that was typed, from before it came from there. */
    public Optional<OffsetDateTime> cotizacionActualizada() {
        return repository.findById(ACTUALIZADA_KEY).map(Configuracion::getValor).map(OffsetDateTime::parse);
    }

    @Transactional
    public void saveCotizacion(BigDecimal cotizacionDolar) {
        saveValue(COTIZACION_KEY, cotizacionDolar.toPlainString());
        saveValue(ACTUALIZADA_KEY, OffsetDateTime.now().toString());
    }

    /** An article in dollars needs it: without it, nothing can be valued in pesos. */
    public BigDecimal requireCotizacionDolar() {
        return cotizacionDolar().orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Todavía no se pudo obtener la cotización del dólar del BROU. Intente de nuevo más tarde."));
    }

    /** One of the prices of the article, in pesos */
    public BigDecimal toPesos(Articulo articulo, BigDecimal precio) {
        if (precio == null || !articulo.enDolares()) return precio;
        return precio.multiply(requireCotizacionDolar()).setScale(2, RoundingMode.HALF_UP);
    }

    /** Saves the formulas and recalculates the sale prices that followed the previous ones. */
    @Transactional
    public void save(String formulaTarjeta, String formulaEfectivo) {
        evaluate(formulaTarjeta, BigDecimal.ONE);
        evaluate(formulaEfectivo, BigDecimal.ONE);
        String tarjetaAnterior = formulaTarjeta();
        String efectivoAnterior = formulaEfectivo();
        for (Articulo articulo : articuloRepository.findAll()) {
            BigDecimal compra = articulo.getUltimoPrecioCompra();
            if (compra == null) continue;
            try {
                if (followsFormula(tarjetaAnterior, compra, articulo.getPrecioVentaTarjeta(), articulo)) {
                    articulo.setPrecioVentaTarjeta(salePrice(formulaTarjeta, compra, articulo));
                }
                if (followsFormula(efectivoAnterior, compra, articulo.getPrecioVentaEfectivo(), articulo)) {
                    articulo.setPrecioVentaEfectivo(salePrice(formulaEfectivo, compra, articulo));
                }
            } catch (ResponseStatusException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fórmula no da un precio válido para "
                        + articulo.getNombre() + ", que se compra a " + compra);
            }
        }
        saveValue(TARJETA_KEY, formulaTarjeta);
        saveValue(EFECTIVO_KEY, formulaEfectivo);
    }

    private void saveValue(String key, String value) {
        Configuracion configuracion = repository.findById(key).orElseGet(Configuracion::new);
        configuracion.setClave(key);
        configuracion.setValor(value.trim());
        repository.save(configuracion);
    }

    /** Sets the purchase price, in the currency of the article. The sale prices follow the formulas, except the ones set by hand. */
    public void changePurchasePrice(Articulo articulo, BigDecimal precioCompra) {
        BigDecimal anterior = articulo.getUltimoPrecioCompra();
        String tarjeta = formulaTarjeta();
        String efectivo = formulaEfectivo();
        if (followsFormula(tarjeta, anterior, articulo.getPrecioVentaTarjeta(), articulo)) {
            articulo.setPrecioVentaTarjeta(salePrice(tarjeta, precioCompra, articulo));
        }
        if (followsFormula(efectivo, anterior, articulo.getPrecioVentaEfectivo(), articulo)) {
            articulo.setPrecioVentaEfectivo(salePrice(efectivo, precioCompra, articulo));
        }
        articulo.setUltimoPrecioCompra(precioCompra);
    }

    private BigDecimal salePrice(String formula, BigDecimal compra, Articulo articulo) {
        BigDecimal precio = evaluate(formula, compra);
        return articulo.enDolares() ? precio : precio.setScale(0, RoundingMode.HALF_UP);
    }

    // One cent of margin: the browser calculates it too, and may round the other way
    private boolean followsFormula(String formula, BigDecimal precioCompra, BigDecimal precioVenta, Articulo articulo) {
        if (precioVenta == null) return true;
        if (precioCompra == null) return false;
        try {
            return salePrice(formula, precioCompra, articulo).subtract(precioVenta).abs().compareTo(new BigDecimal("0.01")) <= 0;
        } catch (ResponseStatusException exception) {
            // The formula gives nothing valid for this cost, so the price was not calculated with it
            return false;
        }
    }

    public BigDecimal evaluate(String formula, BigDecimal precioCompra) {
        try {
            Parser parser = new Parser(formula == null ? "" : formula, precioCompra);
            BigDecimal value = parser.parse();
            if (value.signum() < 0 || value.compareTo(BigDecimal.valueOf(1_000_000_000)) > 0) {
                throw new IllegalArgumentException();
            }
            return value.setScale(2, RoundingMode.HALF_UP);
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fórmula de precios inválida");
        }
    }

    private static class Parser {
        private final String text;
        private final BigDecimal compra;
        private int position;

        Parser(String text, BigDecimal compra) {
            String normalized = text.toLowerCase().replaceAll("\\s+", "");
            normalized = normalized.replace("preciocompra", "__purchase__").replace("compra", "__purchase__")
                    .replace("__purchase__", "preciocompra");
            this.text = normalized;
            this.compra = compra;
        }

        BigDecimal parse() {
            BigDecimal value = expression();
            skipWhitespace();
            if (position != text.length()) throw new IllegalArgumentException();
            return value;
        }

        private BigDecimal expression() {
            BigDecimal value = term();
            while (true) {
                skipWhitespace();
                if (consume('+')) value = value.add(term());
                else if (consume('-')) value = value.subtract(term());
                else return value;
            }
        }

        private BigDecimal term() {
            BigDecimal value = factor();
            while (true) {
                skipWhitespace();
                if (consume('*')) value = value.multiply(factor());
                else if (consume('/')) {
                    BigDecimal divisor = factor();
                    if (divisor.signum() == 0) throw new IllegalArgumentException();
                    value = value.divide(divisor, 12, RoundingMode.HALF_UP);
                } else return value;
            }
        }

        private BigDecimal factor() {
            skipWhitespace();
            if (consume('+')) return factor();
            if (consume('-')) return factor().negate();
            if (consume('(')) {
                BigDecimal value = expression();
                if (!consume(')')) throw new IllegalArgumentException();
                return value;
            }
            if (text.startsWith("preciocompra", position)) {
                position += "preciocompra".length();
                return compra;
            }
            int start = position;
            boolean dot = false;
            while (position < text.length()) {
                char character = text.charAt(position);
                if (Character.isDigit(character)) position++;
                else if (character == '.' && !dot) {
                    dot = true;
                    position++;
                } else break;
            }
            if (start == position) throw new IllegalArgumentException();
            return new BigDecimal(text.substring(start, position));
        }

        private void skipWhitespace() {
            while (position < text.length() && Character.isWhitespace(text.charAt(position))) position++;
        }

        private boolean consume(char character) {
            skipWhitespace();
            if (position < text.length() && text.charAt(position) == character) {
                position++;
                return true;
            }
            return false;
        }
    }
}
