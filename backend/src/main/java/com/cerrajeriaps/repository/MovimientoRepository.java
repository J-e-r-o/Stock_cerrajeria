package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Movimiento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.List;

public interface MovimientoRepository extends JpaRepository<Movimiento, Long> {
    List<Movimiento> findByTipo(String tipo);
    List<Movimiento> findByFechaBetween(OffsetDateTime desde, OffsetDateTime hasta);
    List<Movimiento> findByCanalAndNroOrden(String canal, String nroOrden);
}
