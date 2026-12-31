package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.MovimientoFiltro;
import com.cerrajeriaps.dto.request.MovimientoRequest;
import com.cerrajeriaps.dto.response.MovimientoPaginaResponse;
import com.cerrajeriaps.dto.response.MovimientoResponse;
import com.cerrajeriaps.dto.response.MovimientoUsuarioResponse;
import com.cerrajeriaps.service.interfaces.MovimientoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/movimientos")
public class MovimientoController {
    private final MovimientoService service;
    private final SimpMessagingTemplate messaging;

    public MovimientoController(MovimientoService service, SimpMessagingTemplate messaging) {
        this.service = service;
        this.messaging = messaging;
    }

    @PostMapping
    @PreAuthorize("hasAuthority('USER')")
    public ResponseEntity<MovimientoResponse> create(@Valid @RequestBody MovimientoRequest request, Principal principal) {
        MovimientoResponse movimiento = service.create(request, principal.getName());
        // Already committed. Only a notice, without data: each client reloads through the API with its own token
        messaging.convertAndSend("/topic/stock", "changed");
        return ResponseEntity.status(HttpStatus.CREATED).body(movimiento);
    }

    @GetMapping("/{id}")
    public MovimientoResponse findById(@PathVariable Long id) {
        return service.findById(id);
    }

    @GetMapping
    public MovimientoPaginaResponse findPage(@Valid MovimientoFiltro filtro) {
        return service.findPage(filtro);
    }

    @GetMapping("/usuarios")
    public List<MovimientoUsuarioResponse> findUsuarios() {
        return service.findUsuarios();
    }
}
