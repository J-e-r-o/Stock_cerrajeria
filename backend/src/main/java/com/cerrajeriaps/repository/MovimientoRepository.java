package com.cerrajeriaps.repository;

import com.cerrajeriaps.dto.response.MovimientoUsuarioResponse;
import com.cerrajeriaps.entity.Movimiento;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.time.OffsetDateTime;
import java.util.List;

public interface MovimientoRepository extends JpaRepository<Movimiento, Long>, JpaSpecificationExecutor<Movimiento> {
    List<Movimiento> findByTipo(String tipo);
    List<Movimiento> findByFechaBetween(OffsetDateTime desde, OffsetDateTime hasta);
    List<Movimiento> findByCanalAndNroOrden(String canal, String nroOrden);

    /** Who changed their name is there with each one, the current one last. */
    @Query("""
            SELECT new com.cerrajeriaps.dto.response.MovimientoUsuarioResponse(COALESCE(m.usuarioEmail, m.usuarioNombre), m.usuarioNombre)
            FROM Movimiento m WHERE m.usuarioNombre IS NOT NULL
            GROUP BY m.usuarioEmail, m.usuarioNombre ORDER BY MAX(m.id)
            """)
    List<MovimientoUsuarioResponse> findUsuarios();
}
