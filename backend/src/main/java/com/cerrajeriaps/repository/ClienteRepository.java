package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {
}
