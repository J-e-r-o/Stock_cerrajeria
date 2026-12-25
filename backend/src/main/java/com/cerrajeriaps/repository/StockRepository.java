package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Stock;
import com.cerrajeriaps.entity.StockId;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StockRepository extends JpaRepository<Stock, StockId> {
    List<Stock> findByArticulo_Id(Long articuloId);
    List<Stock> findByAlmacen_Id(Long almacenId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Stock s where s.id = :id")
    Optional<Stock> findByIdForUpdate(@Param("id") StockId id);

    @Modifying(flushAutomatically = true)
    @Query(value = """
            UPDATE stock
               SET cantidad = cantidad - :cantidad
             WHERE articulo_id = :articuloId
               AND almacen_id = :almacenId
               AND cantidad >= :cantidad
            """, nativeQuery = true)
    int subtractIfEnough(@Param("articuloId") Long articuloId,
                         @Param("almacenId") Long almacenId,
                         @Param("cantidad") int cantidad);

    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO stock (articulo_id, almacen_id, cantidad)
            VALUES (:articuloId, :almacenId, :cantidad)
            ON CONFLICT (articulo_id, almacen_id)
            DO UPDATE SET cantidad = stock.cantidad + EXCLUDED.cantidad
            """, nativeQuery = true)
    void addOrCreate(@Param("articuloId") Long articuloId,
                     @Param("almacenId") Long almacenId,
                     @Param("cantidad") int cantidad);

    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO stock (articulo_id, almacen_id, cantidad)
            VALUES (:articuloId, :almacenId, :cantidad)
            ON CONFLICT (articulo_id, almacen_id)
            DO UPDATE SET cantidad = EXCLUDED.cantidad
            """, nativeQuery = true)
    void setExact(@Param("articuloId") Long articuloId,
                  @Param("almacenId") Long almacenId,
                  @Param("cantidad") int cantidad);
}
