package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.ArticuloRequest;
import com.cerrajeriaps.dto.response.ArticuloResponse;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.ArticuloCategoria;
import com.cerrajeriaps.entity.ArticuloCategoriaId;
import com.cerrajeriaps.entity.ArticuloProveedor;
import com.cerrajeriaps.entity.ArticuloProveedorId;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.entity.StockId;
import com.cerrajeriaps.mapper.ArticuloMapper;
import com.cerrajeriaps.repository.AlmacenRepository;
import com.cerrajeriaps.repository.ArticuloCategoriaRepository;
import com.cerrajeriaps.repository.ArticuloProveedorRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.CategoriaRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.ProveedorRepository;
import com.cerrajeriaps.repository.StockMensualRepository;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.interfaces.ArticuloService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class ArticuloServiceImpl implements ArticuloService {
    private final ArticuloRepository repository;
    private final ArticuloMapper mapper;
    private final AlmacenRepository almacenRepository;
    private final ProveedorRepository proveedorRepository;
    private final ArticuloProveedorRepository articuloProveedorRepository;
    private final StockRepository stockRepository;
    private final PriceFormulaService priceFormulaService;
    private final CategoriaRepository categoriaRepository;
    private final ArticuloCategoriaRepository articuloCategoriaRepository;
    private final MovimientoLineaRepository movimientoLineaRepository;
    private final StockMensualRepository stockMensualRepository;

    public ArticuloServiceImpl(ArticuloRepository repository, ArticuloMapper mapper,
                               AlmacenRepository almacenRepository,
                               ProveedorRepository proveedorRepository,
                               ArticuloProveedorRepository articuloProveedorRepository,
                               StockRepository stockRepository,
                               PriceFormulaService priceFormulaService,
                               CategoriaRepository categoriaRepository,
                               ArticuloCategoriaRepository articuloCategoriaRepository,
                               MovimientoLineaRepository movimientoLineaRepository,
                               StockMensualRepository stockMensualRepository) {
        this.repository = repository;
        this.mapper = mapper;
        this.almacenRepository = almacenRepository;
        this.proveedorRepository = proveedorRepository;
        this.articuloProveedorRepository = articuloProveedorRepository;
        this.stockRepository = stockRepository;
        this.priceFormulaService = priceFormulaService;
        this.categoriaRepository = categoriaRepository;
        this.articuloCategoriaRepository = articuloCategoriaRepository;
        this.movimientoLineaRepository = movimientoLineaRepository;
        this.stockMensualRepository = stockMensualRepository;
    }

    @Override
    public ArticuloResponse create(ArticuloRequest request) {
        if (repository.existsBySku(request.getSku())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe un artículo con ese SKU");
        }
        if (request.getAlmacenInicialId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El almacén inicial es obligatorio");
        }
        if (request.getProveedorIds() == null || request.getProveedorIds().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Se requiere al menos un proveedor");
        }
        if (request.getProveedorIds().stream().distinct().count() != request.getProveedorIds().size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Los proveedores no pueden repetirse");
        }
        int stockInicial = request.getStockInicial() == null ? 0 : request.getStockInicial();
        if (stockInicial < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El stock inicial no puede ser negativo");
        }
        Articulo entity = mapper.toEntity(request);
        entity.setEstado("activo");
        if (entity.enDolares()) priceFormulaService.requireCotizacionDolar();
        if (request.getUltimoPrecioCompra() != null) {
            if (request.getPrecioVentaTarjeta() == null) {
                entity.setPrecioVentaTarjeta(priceFormulaService.evaluate(
                        priceFormulaService.formulaTarjeta(), request.getUltimoPrecioCompra()));
            }
            if (request.getPrecioVentaEfectivo() == null) {
                entity.setPrecioVentaEfectivo(priceFormulaService.evaluate(
                        priceFormulaService.formulaEfectivo(), request.getUltimoPrecioCompra()));
            }
        }
        entity = repository.save(entity);

        var almacen = almacenRepository.findById(request.getAlmacenInicialId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Almacén no encontrado"));
        Stock stock = new Stock();
        stock.setId(new StockId(entity.getId(), almacen.getId()));
        stock.setArticulo(entity);
        stock.setAlmacen(almacen);
        stock.setCantidad(stockInicial);
        stockRepository.save(stock);

        for (Long proveedorId : request.getProveedorIds()) {
            var proveedor = proveedorRepository.findById(proveedorId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proveedor no encontrado"));
            ArticuloProveedor relacion = new ArticuloProveedor();
            relacion.setId(new ArticuloProveedorId(entity.getId(), proveedor.getId()));
            relacion.setArticulo(entity);
            relacion.setProveedor(proveedor);
            articuloProveedorRepository.save(relacion);
        }
        if (request.getCategoriaIds() != null) {
            for (Long categoriaId : request.getCategoriaIds().stream().distinct().toList()) {
                var categoria = categoriaRepository.findById(categoriaId)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Categoría no encontrada"));
                ArticuloCategoria relacion = new ArticuloCategoria();
                relacion.setId(new ArticuloCategoriaId(entity.getId(), categoria.getId()));
                relacion.setArticulo(entity);
                relacion.setCategoria(categoria);
                articuloCategoriaRepository.save(relacion);
            }
        }
        return mapper.toResponse(entity);
    }

    @Override
    public ArticuloResponse update(Long id, ArticuloRequest request) {
        Articulo entity = findEntity(id);
        if (request.getSku() != null) entity.setSku(request.getSku());
        if (request.getNombre() != null) entity.setNombre(request.getNombre());
        if (request.getMarca() != null) entity.setMarca(request.getMarca());
        if (request.getDescripcion() != null) entity.setDescripcion(request.getDescripcion());
        if (request.getImagenUrl() != null) entity.setImagenUrl(request.getImagenUrl());
        if (request.getPrecioVenta() != null) entity.setPrecioVenta(request.getPrecioVenta());
        if (request.getMoneda() != null) entity.setMoneda(request.getMoneda());
        if (entity.enDolares()) priceFormulaService.requireCotizacionDolar();
        if (request.getUltimoPrecioCompra() != null) entity.setUltimoPrecioCompra(request.getUltimoPrecioCompra());
        if (request.getPrecioVentaTarjeta() != null) entity.setPrecioVentaTarjeta(request.getPrecioVentaTarjeta());
        if (request.getPrecioVentaEfectivo() != null) entity.setPrecioVentaEfectivo(request.getPrecioVentaEfectivo());
        if (request.getUltimoPrecioCompra() != null) {
            if (request.getPrecioVentaTarjeta() == null) entity.setPrecioVentaTarjeta(priceFormulaService.evaluate(
                    priceFormulaService.formulaTarjeta(), request.getUltimoPrecioCompra()));
            if (request.getPrecioVentaEfectivo() == null) entity.setPrecioVentaEfectivo(priceFormulaService.evaluate(
                    priceFormulaService.formulaEfectivo(), request.getUltimoPrecioCompra()));
        }
        if (request.getStockMinimo() != null) entity.setStockMinimo(request.getStockMinimo());
        if (request.getEstado() != null) entity.setEstado(request.getEstado());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public ArticuloResponse findById(Long id) {
        return mapper.toResponse(findEntity(id));
    }

    @Override
    public List<ArticuloResponse> findAll() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    public List<ArticuloResponse> search(String q, Long categoriaId, String marca, Long almacenId) {
        // Every word has to be there, in any order: "candado 40" finds "Candado Yale 40mm"
        List<String> palabras = q == null || q.isBlank() ? List.of() : List.of(q.trim().toLowerCase().split("\\s+"));
        return repository.search(categoriaId, almacenId).stream()
                .filter(articulo -> {
                    String texto = (articulo.getSku() + " " + articulo.getNombre()).toLowerCase();
                    return palabras.stream().allMatch(texto::contains);
                })
                .map(mapper::toResponse).toList();
    }

    @Override
    public Optional<ArticuloResponse> delete(Long id) {
        Articulo articulo = findEntity(id);
        var cierres = stockMensualRepository.findById_ArticuloId(id);
        // Every closing has a row for every article: with 0 units, taking it out does not change the closing
        if (movimientoLineaRepository.existsByArticulo_Id(id) || cierres.stream().anyMatch(cierre -> cierre.getCantidad() > 0)) {
            articulo.setEstado("inactivo");
            return Optional.of(mapper.toResponse(articulo));
        }
        stockMensualRepository.deleteAll(cierres);
        stockRepository.deleteAll(stockRepository.findByArticulo_Id(id));
        articuloCategoriaRepository.deleteAll(articuloCategoriaRepository.findByArticulo_Id(id));
        articuloProveedorRepository.deleteAll(articuloProveedorRepository.findByArticulo_Id(id));
        repository.delete(articulo);
        return Optional.empty();
    }

    private Articulo findEntity(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Artículo no encontrado"));
    }
}
