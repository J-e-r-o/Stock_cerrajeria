package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Imagen;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

public interface ImagenRepository extends JpaRepository<Imagen, UUID> {
    /** The recent ones stay: they can be from a form that is still open. like, because the address can have the domain. */
    @Modifying
    @Transactional
    @Query(nativeQuery = true, value = """
            delete from imagen i
             where i.creada < now() - interval '7 days'
               and not exists (select 1 from articulo a
                                where a.imagen_url like '%' || cast(i.id as text) || '%')
            """)
    int deleteUnused();
}
