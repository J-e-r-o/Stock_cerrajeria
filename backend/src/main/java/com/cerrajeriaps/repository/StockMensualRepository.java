package com.cerrajeriaps.repository;

import com.cerrajeriaps.dto.response.CierreResponse;
import com.cerrajeriaps.entity.StockMensual;
import com.cerrajeriaps.entity.StockMensualId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;

public interface StockMensualRepository extends JpaRepository<StockMensual, StockMensualId> {
    List<StockMensual> findById_Periodo(LocalDate periodo);
    List<StockMensual> findById_PeriodoAndId_AlmacenId(LocalDate periodo, Long almacenId);
    List<StockMensual> findById_ArticuloId(Long articuloId);
    List<StockMensual> findById_AlmacenId(Long almacenId);

    @Query("""
            select new com.cerrajeriaps.dto.response.CierreResponse(s.id.periodo, sum(s.cantidad), sum(s.valor), max(s.cerrado))
            from StockMensual s group by s.id.periodo order by s.id.periodo desc""")
    List<CierreResponse> findCierres();
}
