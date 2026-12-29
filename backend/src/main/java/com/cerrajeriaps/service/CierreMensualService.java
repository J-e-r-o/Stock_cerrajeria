package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.ProgramacionCierre;
import com.cerrajeriaps.entity.Configuracion;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.entity.StockMensual;
import com.cerrajeriaps.entity.StockMensualId;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.ConfiguracionRepository;
import com.cerrajeriaps.repository.StockMensualRepository;
import com.cerrajeriaps.repository.StockRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;

@Service
public class CierreMensualService {
    private static final Logger logger = LoggerFactory.getLogger(CierreMensualService.class);
    private static final String ZONA = "America/Montevideo";
    public static final ZoneId URUGUAY = ZoneId.of(ZONA);
    private static final String DIA_KEY = "cierre.dia";

    private final StockMensualRepository stockMensualRepository;
    private final StockRepository stockRepository;
    private final ArticuloRepository articuloRepository;
    private final AlmacenRepository almacenRepository;
    private final ConfiguracionRepository configuracionRepository;
    private final PriceFormulaService formulas;

    public CierreMensualService(StockMensualRepository stockMensualRepository,
                                StockRepository stockRepository,
                                ArticuloRepository articuloRepository,
                                AlmacenRepository almacenRepository,
                                ConfiguracionRepository configuracionRepository,
                                PriceFormulaService formulas) {
        this.stockMensualRepository = stockMensualRepository;
        this.stockRepository = stockRepository;
        this.articuloRepository = articuloRepository;
        this.almacenRepository = almacenRepository;
        this.configuracionRepository = configuracionRepository;
        this.formulas = formulas;
    }

    public ProgramacionCierre programacion() {
        return new ProgramacionCierre(configuracionRepository.findById(DIA_KEY)
                .map(configuracion -> Integer.valueOf(configuracion.getValor())).orElse(null));
    }

    public void programar(ProgramacionCierre programacion) {
        if (programacion.dia() == null) {
            configuracionRepository.deleteById(DIA_KEY);
            return;
        }
        Configuracion configuracion = new Configuracion();
        configuracion.setClave(DIA_KEY);
        configuracion.setValor(programacion.dia().toString());
        configuracionRepository.save(configuracion);
    }

    // shortcut: a night with the server off leaves the month without its closing, keep the last run if that happens
    // Twice, in case the first one fails: the second does nothing when the month is already closed
    @Scheduled(cron = "0 50/5 23 * * *", zone = ZONA)
    @Transactional
    public void cerrarProgramado() {
        cerrarProgramado(LocalDate.now(URUGUAY));
    }

    /** Closes the month if this is the chosen day. One closed by hand stays as it is. */
    @Transactional
    public void cerrarProgramado(LocalDate hoy) {
        Integer dia = programacion().dia();
        if (dia == null || hoy.getDayOfMonth() != Math.min(dia, hoy.lengthOfMonth())) return;
        YearMonth mes = YearMonth.from(hoy);
        if (existe(mes)) return;
        cerrar(mes);
        logger.info("Cierre automático de {} guardado", mes);
    }

    public boolean existe(YearMonth mes) {
        return !stockMensualRepository.findById_Periodo(mes.atDay(1)).isEmpty();
    }

    /** Saves the stock of this moment as the closing of the month, over the one it had. */
    @Transactional
    public void cerrar(YearMonth mes) {
        LocalDate periodo = mes.atDay(1);
        OffsetDateTime ahora = OffsetDateTime.now();
        Map<String, Integer> cantidades = new HashMap<>();
        for (Stock stock : stockRepository.findAll()) {
            cantidades.put(stock.getId().getArticuloId() + ":" + stock.getId().getAlmacenId(),
                    stock.getCantidad());
        }

        Map<String, StockMensual> porClave = new HashMap<>();
        for (StockMensual item : stockMensualRepository.findById_Periodo(periodo)) {
            porClave.put(item.getId().getArticuloId() + ":" + item.getId().getAlmacenId(), item);
        }

        List<StockMensual> snapshots = new ArrayList<>();
        for (var articulo : articuloRepository.findAll()) {
            for (var almacen : almacenRepository.findAll()) {
                String clave = articulo.getId() + ":" + almacen.getId();
                int cantidad = cantidades.getOrDefault(clave, 0);
                BigDecimal valor = articulo.getUltimoPrecioCompra() == null
                        ? BigDecimal.ZERO
                        : formulas.toPesos(articulo, articulo.getUltimoPrecioCompra()).multiply(BigDecimal.valueOf(cantidad));

                StockMensual item = porClave.getOrDefault(clave, new StockMensual());
                item.setId(new StockMensualId(periodo, articulo.getId(), almacen.getId()));
                item.setArticulo(articulo);
                item.setAlmacen(almacen);
                item.setCantidad(cantidad);
                item.setValor(valor);
                item.setCerrado(ahora);
                snapshots.add(item);
            }
        }
        stockMensualRepository.saveAll(snapshots);
    }
}
