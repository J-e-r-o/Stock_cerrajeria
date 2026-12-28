package com.cerrajeriaps;

import com.cerrajeriaps.controller.InformeController;
import com.cerrajeriaps.repository.ArticuloCategoriaRepository;
import com.cerrajeriaps.repository.MovimientoLineaRepository;
import com.cerrajeriaps.repository.MovimientoRepository;
import com.cerrajeriaps.repository.StockRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class InformeControllerTests {

    @Test
    void daysAreCutAtMidnightInUruguay() {
        MovimientoRepository movimientos = mock(MovimientoRepository.class);
        InformeController controller = new InformeController(movimientos, mock(MovimientoLineaRepository.class),
                mock(ArticuloCategoriaRepository.class), mock(StockRepository.class));

        controller.find(LocalDate.of(2026, 12, 25), LocalDate.of(2026, 12, 25));

        ArgumentCaptor<OffsetDateTime> inicio = ArgumentCaptor.forClass(OffsetDateTime.class);
        ArgumentCaptor<OffsetDateTime> fin = ArgumentCaptor.forClass(OffsetDateTime.class);
        verify(movimientos).findByFechaBetween(inicio.capture(), fin.capture());
        // 00:00 in Uruguay is 03:00 UTC: a sale at 22:00 on the 25th belongs to the 25th
        assertEquals(Instant.parse("2026-12-25T03:00:00Z"), inicio.getValue().toInstant());
        assertEquals(Instant.parse("2026-12-26T03:00:00Z"), fin.getValue().toInstant());
    }
}
