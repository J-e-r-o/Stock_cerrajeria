package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.MovimientoLineaRequest;
import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoLineaResponse;
import com.cerrajeriaps.dto.response.MovimientoResponse;
import com.cerrajeriaps.entity.*;
import com.cerrajeriaps.repository.*;
import com.cerrajeriaps.service.interfaces.MovimientoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class MovimientoServiceImpl implements MovimientoService {
    private static final Logger log = LoggerFactory.getLogger(MovimientoServiceImpl.class);
    private final MovimientoRepository movimientoRepository;
    private final MovimientoLineaRepository lineaRepository;
    private final ArticuloRepository articuloRepository;
    private final AlmacenRepository almacenRepository;
    private final ClienteRepository clienteRepository;
    private final ProveedorRepository proveedorRepository;
    private final ArticuloProveedorRepository articuloProveedorRepository;
    private final StockRepository stockRepository;
    private final PriceFormulaService priceFormulaService;

    public MovimientoServiceImpl(MovimientoRepository movimientoRepository,
                                 MovimientoLineaRepository lineaRepository,
                                 ArticuloRepository articuloRepository,
                                 AlmacenRepository almacenRepository,
                                 ClienteRepository clienteRepository,
                                 ProveedorRepository proveedorRepository,
                                 ArticuloProveedorRepository articuloProveedorRepository,
                                 StockRepository stockRepository,
                                 PriceFormulaService priceFormulaService) {
        this.movimientoRepository = movimientoRepository;
        this.lineaRepository = lineaRepository;
        this.articuloRepository = articuloRepository;
        this.almacenRepository = almacenRepository;
        this.clienteRepository = clienteRepository;
        this.proveedorRepository = proveedorRepository;
        this.articuloProveedorRepository = articuloProveedorRepository;
        this.stockRepository = stockRepository;
        this.priceFormulaService = priceFormulaService;
    }

    @Override
    @Transactional
    public MovimientoResponse create(MovimientoRequest request) {
        validateRequest(request);
        boolean posibleOrdenDuplicada = hasDuplicateChannelOrder(request);

        Movimiento movimiento = new Movimiento();
        movimiento.setFecha(request.getFecha());
        movimiento.setTipo(request.getTipo());
        movimiento.setDescripcion(request.getDescripcion());
        movimiento.setCanal(request.getCanal());
        movimiento.setNroOrden(request.getNroOrden());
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
            linea.setPrecioUnitario(lineaRequest.getPrecioUnitario());
            if (lineaRequest.getProveedorId() != null) {
                linea.setProveedor(proveedorRepository.findById(lineaRequest.getProveedorId())
                        .orElseThrow(() -> notFound("Proveedor no encontrado")));
            }
            lineaRepository.save(linea);
            aplicarStock(movimiento, articulo, lineaRequest);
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
                || request.getCanal() != null || request.getNroOrden() != null)) {
            throw badRequest("Cliente, canal y orden solo corresponden a ventas");
        }
        if (request.getCanal() != null
                && !List.of("mostrador", "mercado_libre", "shopify").contains(request.getCanal())) {
            throw badRequest("Canal inválido");
        }

        Set<Long> articulos = new HashSet<>();
        for (MovimientoLineaRequest linea : request.getLineas()) {
            if (!ajuste && linea.getCantidad() < 1) {
                throw badRequest("La cantidad tiene que ser mayor que 0");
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

    private void aplicarStock(Movimiento movimiento, Articulo articulo, MovimientoLineaRequest request) {
        switch (movimiento.getTipo()) {
            case "entrada" -> {
                addStock(articulo, movimiento.getAlmacenDestino(), request.getCantidad());
                if (request.getPrecioUnitario() != null) {
                    priceFormulaService.changePurchasePrice(articulo, request.getPrecioUnitario());
                    articuloRepository.save(articulo);
                }
            }
            case "venta", "consumo", "perdida" ->
                    removeStock(articulo, movimiento.getAlmacenOrigen(), request.getCantidad());
            case "transferencia" -> {
                removeStock(articulo, movimiento.getAlmacenOrigen(), request.getCantidad());
                addStock(articulo, movimiento.getAlmacenDestino(), request.getCantidad());
            }
            case "ajuste" -> {
                if (movimiento.getAlmacenOrigen() != null) {
                    stockRepository.setExact(articulo.getId(), movimiento.getAlmacenOrigen().getId(),
                            request.getCantidad());
                } else {
                    stockRepository.setExact(articulo.getId(), movimiento.getAlmacenDestino().getId(),
                            request.getCantidad());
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
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No alcanza el stock de "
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
        MovimientoResponse response = new MovimientoResponse();
        response.setId(movimiento.getId());
        response.setFecha(movimiento.getFecha());
        response.setTipo(movimiento.getTipo());
        response.setAlmacenOrigenId(movimiento.getAlmacenOrigen() != null ? movimiento.getAlmacenOrigen().getId() : null);
        response.setAlmacenDestinoId(movimiento.getAlmacenDestino() != null ? movimiento.getAlmacenDestino().getId() : null);
        response.setClienteId(movimiento.getCliente() != null ? movimiento.getCliente().getId() : null);
        response.setCanal(movimiento.getCanal());
        response.setNroOrden(movimiento.getNroOrden());
        response.setDescripcion(movimiento.getDescripcion());
        response.setLineas(lineaRepository.findByMovimiento_Id(id).stream().map(this::toLineaResponse).toList());
        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MovimientoResponse> findAll() {
        return movimientoRepository.findAll().stream().map(m -> findById(m.getId())).toList();
    }

    private MovimientoLineaResponse toLineaResponse(MovimientoLinea linea) {
        MovimientoLineaResponse response = new MovimientoLineaResponse();
        response.setId(linea.getId());
        response.setMovimientoId(linea.getMovimiento().getId());
        response.setArticuloId(linea.getArticulo().getId());
        response.setProveedorId(linea.getProveedor() != null ? linea.getProveedor().getId() : null);
        response.setCantidad(linea.getCantidad());
        response.setPrecioUnitario(linea.getPrecioUnitario());
        return response;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
}
