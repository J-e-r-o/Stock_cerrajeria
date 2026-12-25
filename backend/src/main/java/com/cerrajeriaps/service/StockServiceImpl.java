package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.response.StockResponse;
import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.repository.StockRepository;
import com.cerrajeriaps.service.interfaces.StockService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class StockServiceImpl implements StockService {
    private final StockRepository repository;

    public StockServiceImpl(StockRepository repository) {
        this.repository = repository;
    }

    @Override
    public List<StockResponse> findAll() {
        return repository.findAll().stream().map(this::toResponse).toList();
    }

    @Override
    public List<StockResponse> findByArticulo(Long articuloId) {
        return repository.findByArticulo_Id(articuloId).stream().map(this::toResponse).toList();
    }

    @Override
    public List<StockResponse> findByAlmacen(Long almacenId) {
        return repository.findByAlmacen_Id(almacenId).stream().map(this::toResponse).toList();
    }

    private StockResponse toResponse(Stock stock) {
        StockResponse response = new StockResponse();
        response.setArticuloId(stock.getArticulo().getId());
        response.setAlmacenId(stock.getAlmacen().getId());
        response.setCantidad(stock.getCantidad());
        return response;
    }
}
