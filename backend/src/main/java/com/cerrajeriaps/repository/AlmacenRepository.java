package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Almacen;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AlmacenRepository extends JpaRepository<Almacen, Long> {
    Optional<Almacen> findByCodigo(String codigo);
}
