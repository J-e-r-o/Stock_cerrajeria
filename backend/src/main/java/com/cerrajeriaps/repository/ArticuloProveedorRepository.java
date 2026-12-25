package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.ArticuloProveedor;
import com.cerrajeriaps.entity.ArticuloProveedorId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ArticuloProveedorRepository extends JpaRepository<ArticuloProveedor, ArticuloProveedorId> {
    List<ArticuloProveedor> findByArticulo_Id(Long articuloId);
    List<ArticuloProveedor> findByProveedor_Id(Long proveedorId);
}
