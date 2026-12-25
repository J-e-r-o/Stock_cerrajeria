package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.response.StockResponse;

import java.util.List;

public interface StockService {
    List<StockResponse> findAll();
    List<StockResponse> findByArticulo(Long articuloId);
    List<StockResponse> findByAlmacen(Long almacenId);
}
