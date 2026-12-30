package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.MovimientoFiltro;
import com.cerrajeriaps.dto.request.MovimientoLineaRequest;
import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoLineaResponse;
import com.cerrajeriaps.dto.response.MovimientoPaginaResponse;
import com.cerrajeriaps.dto.response.MovimientoResponse;
import com.cerrajeriaps.dto.response.MovimientoUsuarioResponse;
import com.cerrajeriaps.entity.*;
import com.cerrajeriaps.exception.UserNotFoundException;
import com.cerrajeriaps.repository.*;
import com.cerrajeriaps.service.interfaces.MovimientoService;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Subquery;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class MovimientoServiceImpl implements MovimientoService {
    private static final Logger log = LoggerFactory.getLogger(MovimientoServiceImpl.class);
    private static final int POR_PAGINA = 50;
    private final MovimientoRepository movimientoRepository;
    private final MovimientoLineaRepository lineaRepository;
    private final ArticuloRepository articuloRepository;
    private final AlmacenRepository almacenRepository;
    private final ClienteRepository clienteRepository;
    private final ProveedorRepository proveedorRepository;
    private final ArticuloProveedorRepository articuloProveedorRepository;
    private final StockRepository stockRepository;
    private final PriceFormulaService priceFormulaService;
    private final UserRepository userRepository;

    public MovimientoServiceImpl(MovimientoRepository movimientoRepository,
                                 MovimientoLineaRepository lineaRepository,
                                 ArticuloRepository articuloRepository,
                                 AlmacenRepository almacenRepository,
                                 ClienteRepository clienteRepository,
                                 ProveedorRepository proveedorRepository,
                                 ArticuloProveedorRepository articuloProveedorRepository,
                                 StockRepository stockRepository,
                                 PriceFormulaService priceFormulaService,
                                 UserRepository userRepository) {
        this.movimientoRepository = movimientoRepository;
        this.lineaRepository = lineaRepository;
        this.articuloRepository = articuloRepository;
        this.almacenRepository = almacenRepository;
        this.clienteRepository = clienteRepository;
        this.proveedorRepository = proveedorRepository;
        this.articuloProveedorRepository = articuloProveedorRepository;
        this.stockRepository = stockRepository;
        this.priceFormulaService = priceFormulaService;
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public MovimientoResponse create(MovimientoRequest request, String userEmail) {
        validateRequest(request);
        boolean posibleOrdenDuplicada = hasDuplicateChannelOrder(request);

        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new UserNotFoundException("User not found."));
        Movimiento movimiento = new Movimiento();
        movimiento.setUsuarioNombre(user.getName());
        movimiento.setUsuarioEmail(user.getEmail());
        movimiento.setFecha(request.getFecha());
        movimiento.setTipo(request.getTipo());
        movimiento.setDescripcion(request.getDescripcion());
        movimiento.setCanal(request.getCanal());
        movimiento.setFormaPago(request.getFormaPago());
        movimiento.setNroOrden(request.getNroOrden());
        movimiento.setCotizacionDolar(request.getCotizacionDolar());
        if (request.getAlmacenOrigenId() != null) {
            movimiento.setAlmacenOrigen(findAlmacen(request.getAlmacenOrigenId()));
        }
        if (request.getAlmacenDestinoId() != null) {
            movimiento.setAlmacenDestino(findAlmacen(request.getAlmacenDestinoId()));
        }
        if (request.getClienteId() != null) {
            movimiento.setCliente(clienteRepository.findById(request.getClienteId())
                    .orElseThrow(() -> notFound("Cliente no encontrado")));
        }
        movimiento = movimientoRepository.save(movimiento);

        for (MovimientoLineaRequest lineaRequest : request.getLineas()) {
            Articulo articulo = articuloRepository.findById(lineaRequest.getArticuloId())
                    .orElseThrow(() -> notFound("Artículo no encontrado"));
            MovimientoLinea linea = new MovimientoLinea();
            linea.setMovimiento(movimiento);
            linea.setArticulo(articulo);
            linea.setCantidad(lineaRequest.getCantidad());
            BigDecimal precio = lineaRequest.getPrecioUnitario();
            if (request.getCotizacionDolar() != null && precio != null) {
                linea.setPrecioDolares(precio);
                precio = precio.multiply(request.getCotizacionDolar()).setScale(2, RoundingMode.HALF_UP);
            }
            linea.setPrecioUnitario(precio);
            if (lineaRequest.getProveedorId() != null) {
                linea.setProveedor(proveedorRepository.findById(lineaRequest.getProveedorId())
                        .orElseThrow(() -> notFound("Proveedor no encontrado")));
            }
            lineaRepository.save(linea);
            aplicarStock(movimiento, articulo, linea);
        }

        MovimientoResponse response = findById(movimiento.getId());
        if (posibleOrdenDuplicada) {
            response.setAdvertencia("Posible orden duplicada para canal y número de orden");
        }
        return response;
    }

    private boolean hasDuplicateChannelOrder(MovimientoRequest request) {
        if ("venta".equals(request.getTipo())
                && request.getCanal() != null
                && request.getNroOrden() != null
                && !movimientoRepository
                        .findByCanalAndNroOrden(request.getCanal(), request.getNroOrden())
                        .isEmpty()) {
            log.warn("Posible orden duplicada: canal={}, nroOrden={}",
                    request.getCanal(), request.getNroOrden());
            return true;
        }
        return false;
    }

    private void validateRequest(MovimientoRequest request) {
        if (request.getTipo() == null) {
            throw badRequest("El tipo es obligatorio");
        }
        String tipo = request.getTipo();
        Long origen = request.getAlmacenOrigenId();
        Long destino = request.getAlmacenDestinoId();

        boolean entrada = tipo.equals("entrada");
        boolean salida = tipo.equals("venta") || tipo.equals("consumo") || tipo.equals("perdida");
        boolean transferencia = tipo.equals("transferencia");
        boolean ajuste = tipo.equals("ajuste");
        if (!entrada && !salida && !transferencia && !ajuste) {
            throw badRequest("Tipo de movimiento inválido");
        }
        if (entrada && (origen != null || destino == null)) throw badRequest("Una entrada requiere solo destino");
        if (salida && (origen == null || destino != null)) throw badRequest("Este movimiento requiere solo origen");
        if (transferencia && (origen == null || destino == null || origen.equals(destino))) {
            throw badRequest("Una transferencia requiere origen y destino distintos");
        }
        if (ajuste && ((origen == null) == (destino == null))) {
            throw badRequest("Un ajuste requiere exactamente origen o destino");
        }

        if (!tipo.equals("venta") && (request.getClienteId() != null
                || request.getCanal() != null || request.getNroOrden() != null || request.getFormaPago() != null)) {
            throw badRequest("Cliente, canal, orden y forma de pago solo corresponden a ventas");
        }
        if (request.getCanal() != null
                && !List.of("mostrador", "mercado_libre", "shopify").contains(request.getCanal())) {
            throw badRequest("Canal inválido");
        }
        if (request.getFormaPago() != null && !List.of("efectivo", "tarjeta").contains(request.getFormaPago())) {
            throw badRequest("Forma de pago inválida");
        }

        if (!entrada && request.getCotizacionDolar() != null) {
            throw badRequest("La cotización del dólar solo corresponde a entradas");
        }

        Set<Long> articulos = new HashSet<>();
        for (MovimientoLineaRequest linea : request.getLineas()) {
            if (!ajuste && linea.getCantidad() < 1) {
                throw badRequest("La cantidad debe ser mayor que 0");
            }
            if (!articulos.add(linea.getArticuloId())) {
                throw badRequest("No puede haber artículos repetidos en un movimiento");
            }
            if (!entrada && linea.getProveedorId() != null) {
                throw badRequest("Proveedor solo corresponde a entradas");
            }
            if (entrada && linea.getProveedorId() != null
                    && !articuloProveedorRepository.existsById(
                            new ArticuloProveedorId(linea.getArticuloId(), linea.getProveedorId()))) {
                throw badRequest("El proveedor no está asociado al artículo");
            }
        }
    }

    private void aplicarStock(Movimiento movimiento, Articulo articulo, MovimientoLinea linea) {
        switch (movimiento.getTipo()) {
            case "entrada" -> {
                addStock(articulo, movimiento.getAlmacenDestino(), linea.getCantidad());
                if (linea.getPrecioUnitario() != null) {
                    BigDecimal compra = linea.getPrecioUnitario();
                    if (articulo.enDolares()) {
                        compra = linea.getPrecioDolares() != null ? linea.getPrecioDolares()
                                : compra.divide(priceFormulaService.requireCotizacionDolar(), 2, RoundingMode.HALF_UP);
                    }
                    priceFormulaService.changePurchasePrice(articulo, compra);
                    articuloRepository.save(articulo);
                }
            }
            case "venta", "consumo", "perdida" ->
                    removeStock(articulo, movimiento.getAlmacenOrigen(), linea.getCantidad());
            case "transferencia" -> {
                removeStock(articulo, movimiento.getAlmacenOrigen(), linea.getCantidad());
                addStock(articulo, movimiento.getAlmacenDestino(), linea.getCantidad());
            }
            case "ajuste" -> {
                if (movimiento.getAlmacenOrigen() != null) {
                    stockRepository.setExact(articulo.getId(), movimiento.getAlmacenOrigen().getId(),
                            linea.getCantidad());
                } else {
                    stockRepository.setExact(articulo.getId(), movimiento.getAlmacenDestino().getId(),
                            linea.getCantidad());
                }
            }
            default -> throw badRequest("Tipo de movimiento inválido");
        }
    }

    private void removeStock(Articulo articulo, Almacen almacen, int cantidad) {
        int updated = stockRepository.subtractIfEnough(
                articulo.getId(), almacen.getId(), cantidad);
        if (updated != 1) {
            int quedan = stockRepository.findById(new StockId(articulo.getId(), almacen.getId()))
                    .map(Stock::getCantidad).orElse(0);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No hay stock suficiente de "
                    + articulo.getNombre() + " en " + almacen.getNombre() + ": quedan " + quedan);
        }
    }

    private void addStock(Articulo articulo, Almacen almacen, int cantidad) {
        stockRepository.addOrCreate(articulo.getId(), almacen.getId(), cantidad);
    }

    private Almacen findAlmacen(Long id) {
        return almacenRepository.findById(id)
                .orElseThrow(() -> notFound("Almacén no encontrado"));
    }

    @Override
    @Transactional(readOnly = true)
    public MovimientoResponse findById(Long id) {
        Movimiento movimiento = movimientoRepository.findById(id)
                .orElseThrow(() -> notFound("Movimiento no encontrado"));
        return toResponse(movimiento, lineaRepository.findByMovimiento_Id(id));
    }

    private MovimientoResponse toResponse(Movimiento movimiento, List<MovimientoLinea> lineas) {
        MovimientoResponse response = new MovimientoResponse();
        response.setId(movimiento.getId());
        response.setFecha(movimiento.getFecha());
        response.setTipo(movimiento.getTipo());
        response.setAlmacenOrigenId(movimiento.getAlmacenOrigen() != null ? movimiento.getAlmacenOrigen().getId() : null);
        response.setAlmacenDestinoId(movimiento.getAlmacenDestino() != null ? movimiento.getAlmacenDestino().getId() : null);
        response.setClienteId(movimiento.getCliente() != null ? movimiento.getCliente().getId() : null);
        response.setCanal(movimiento.getCanal());
        response.setFormaPago(movimiento.getFormaPago());
        response.setNroOrden(movimiento.getNroOrden());
        response.setDescripcion(movimiento.getDescripcion());
        response.setCotizacionDolar(movimiento.getCotizacionDolar());
        response.setUsuarioNombre(movimiento.getUsuarioNombre());
        response.setUsuarioEmail(movimiento.getUsuarioEmail());
        response.setLineas(lineas.stream().map(this::toLineaResponse).toList());
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public MovimientoPaginaResponse findPage(MovimientoFiltro filtro) {
        Page<Movimiento> pagina = movimientoRepository.findAll(matching(filtro),
                PageRequest.of(filtro.getPagina(), POR_PAGINA, Sort.by(Sort.Direction.DESC, "fecha", "id")));
        // All together: one query for each movement would be slow
        Map<Long, List<MovimientoLinea>> lineas = lineaRepository
                .findByMovimiento_IdInOrderById(pagina.map(Movimiento::getId).getContent()).stream()
                .collect(Collectors.groupingBy(linea -> linea.getMovimiento().getId()));
        return new MovimientoPaginaResponse(
                pagina.map(m -> toResponse(m, lineas.getOrDefault(m.getId(), List.of()))).getContent(), pagina.getTotalElements());
    }

    @Override
    @Transactional(readOnly = true)
    public List<MovimientoUsuarioResponse> findUsuarios() {
        return movimientoRepository.findUsuarios();
    }

    private static Specification<Movimiento> matching(MovimientoFiltro filtro) {
        return (movimiento, query, cb) -> {
            List<Predicate> all = new ArrayList<>();
            if (filtro.getDesde() != null) all.add(cb.greaterThanOrEqualTo(movimiento.get("fecha"), filtro.getDesde()));
            if (filtro.getHasta() != null) all.add(cb.lessThan(movimiento.get("fecha"), filtro.getHasta()));
            if (filtro.getTipo() != null) all.add(cb.equal(movimiento.get("tipo"), filtro.getTipo()));
            if (filtro.getFormaPago() != null) all.add(cb.equal(movimiento.get("formaPago"), filtro.getFormaPago()));
            if (filtro.getCanal() != null) all.add(cb.equal(movimiento.get("canal"), filtro.getCanal()));
            if (filtro.getUsuario() != null) {
                all.add(cb.equal(cb.coalesce(movimiento.get("usuarioEmail"), movimiento.get("usuarioNombre")), filtro.getUsuario()));
            }
            if (filtro.getCliente() != null) all.add(cb.equal(movimiento.get("cliente").get("id"), filtro.getCliente()));
            if (filtro.getAlmacen() != null) {
                all.add(cb.or(cb.equal(movimiento.get("almacenOrigen").get("id"), filtro.getAlmacen()),
                        cb.equal(movimiento.get("almacenDestino").get("id"), filtro.getAlmacen())));
            }
            boolean articulos = filtro.getArticulo() != null && !filtro.getArticulo().isEmpty();
            if (articulos || filtro.getProveedor() != null) {
                // The product and its supplier, in the same line
                Subquery<Long> lineas = query.subquery(Long.class);
                var linea = lineas.from(MovimientoLinea.class);
                List<Predicate> both = new ArrayList<>();
                if (articulos) both.add(linea.get("articulo").get("id").in(filtro.getArticulo()));
                if (filtro.getProveedor() != null) both.add(cb.equal(linea.get("proveedor").get("id"), filtro.getProveedor()));
                all.add(movimiento.get("id").in(lineas.select(linea.get("movimiento").get("id")).where(both.toArray(Predicate[]::new))));
            }
            return cb.and(all.toArray(Predicate[]::new));
        };
    }

    private MovimientoLineaResponse toLineaResponse(MovimientoLinea linea) {
        MovimientoLineaResponse response = new MovimientoLineaResponse();
        response.setId(linea.getId());
        response.setMovimientoId(linea.getMovimiento().getId());
        response.setArticuloId(linea.getArticulo().getId());
        response.setProveedorId(linea.getProveedor() != null ? linea.getProveedor().getId() : null);
        response.setCantidad(linea.getCantidad());
        response.setPrecioUnitario(linea.getPrecioUnitario());
        response.setPrecioDolares(linea.getPrecioDolares());
        return response;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
}
