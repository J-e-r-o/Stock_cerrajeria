package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Articulo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ArticuloRepository extends JpaRepository<Articulo, Long> {
    Optional<Articulo> findBySku(String sku);
    boolean existsBySku(String sku);
}
