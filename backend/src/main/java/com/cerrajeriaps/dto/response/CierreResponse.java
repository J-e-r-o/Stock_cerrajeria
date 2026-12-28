package com.cerrajeriaps.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;

/** A closed month, with the totals of all its warehouses. */
public record CierreResponse(LocalDate periodo, Long cantidad, BigDecimal valor) {}
