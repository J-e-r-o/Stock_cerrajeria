package com.cerrajeriaps.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

/** A closed month, with the totals of all its warehouses. cerrado: when it was made, null in the ones before V11. */
public record CierreResponse(LocalDate periodo, Long cantidad, BigDecimal valor, OffsetDateTime cerrado) {}
