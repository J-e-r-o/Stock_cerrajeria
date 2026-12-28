package com.cerrajeriaps.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Day of each month to close it. In a shorter month, its last day. Null: only by hand. */
public record ProgramacionCierre(@Min(1) @Max(31) Integer dia) {}
