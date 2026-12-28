-- Falso: entra solo con Google o todavía no aceptó la invitación. En password hay una al azar que nadie conoce.
ALTER TABLE users ADD COLUMN has_password boolean NOT NULL DEFAULT true;
