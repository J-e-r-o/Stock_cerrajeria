package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.PreciosConfigRequest;
import com.cerrajeriaps.dto.response.PreciosConfigResponse;
import com.cerrajeriaps.service.PriceFormulaService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/configuracion/precios")
public class PreciosConfigController {
    private final PriceFormulaService formulas;
    private final SimpMessagingTemplate messaging;

    public PreciosConfigController(PriceFormulaService formulas, SimpMessagingTemplate messaging) {
        this.formulas = formulas;
        this.messaging = messaging;
    }

    @GetMapping
    public PreciosConfigResponse find() {
        return new PreciosConfigResponse(formulas.formulaTarjeta(), formulas.formulaEfectivo(),
                formulas.cotizacionDolar().orElse(null), formulas.cotizacionActualizada().orElse(null));
    }

    @PutMapping
    public ResponseEntity<PreciosConfigResponse> update(@Valid @RequestBody PreciosConfigRequest request) {
        formulas.save(request.getFormulaTarjeta(), request.getFormulaEfectivo());
        messaging.convertAndSend("/topic/stock", "changed");
        return ResponseEntity.ok(find());
    }
}
