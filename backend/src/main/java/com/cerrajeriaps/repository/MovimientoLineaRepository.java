package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.MovimientoLinea;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MovimientoLineaRepository extends JpaRepository<MovimientoLinea, Long> {
    List<MovimientoLinea> findByMovimiento_Id(Long movimientoId);
    List<MovimientoLinea> findByArticulo_Id(Long articuloId);
}
