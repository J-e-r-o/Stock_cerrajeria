package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Imagen;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ImagenRepository extends JpaRepository<Imagen, UUID> {
}
