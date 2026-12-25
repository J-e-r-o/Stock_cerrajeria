package com.cerrajeriaps.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        BigDecimal valorStock,
        long cantidadArticulos,
        long articulosConPocoStock,
        List<ProductoStockResponse> topProductos,
        List<ProductoStockResponse> alertasStock
) {
    public record ProductoStockResponse(
            Long id,
            String sku,
            String nombre,
            int stock,
            Integer stockMinimo
    ) {}
}
