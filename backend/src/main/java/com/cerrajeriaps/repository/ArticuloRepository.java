package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Articulo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ArticuloRepository extends JpaRepository<Articulo, Long> {
    Optional<Articulo> findBySku(String sku);
    boolean existsBySku(String sku);

    @Query("""
            select a from Articulo a
             where (:categoriaId is null or exists (
                    select ac from ArticuloCategoria ac
                     where ac.articulo.id = a.id and ac.categoria.id = :categoriaId
               ))
               and (:almacenId is null or exists (
                    select st from Stock st
                     where st.articulo.id = a.id and st.almacen.id = :almacenId
               ))
             order by a.nombre
            """)
    List<Articulo> search(@Param("categoriaId") Long categoriaId,
                          @Param("almacenId") Long almacenId);
}
