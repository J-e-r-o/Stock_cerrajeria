-- Cuándo se generó. Vacío en los cierres anteriores a este cambio, de los que solo se sabe el mes.
ALTER TABLE stock_mensual ADD COLUMN cerrado timestamp(6) with time zone;
