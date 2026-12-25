package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.ArticuloCategoria;
import com.cerrajeriaps.entity.ArticuloCategoriaId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ArticuloCategoriaRepository extends JpaRepository<ArticuloCategoria, ArticuloCategoriaId> {
    List<ArticuloCategoria> findByArticulo_Id(Long articuloId);
    List<ArticuloCategoria> findByCategoria_Id(Long categoriaId);
}
