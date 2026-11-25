ALTER TABLE reservas
  ADD COLUMN planes_pago INT NULL AFTER observaciones,
  ADD COLUMN cantidad_cuotas INT NOT NULL DEFAULT 0 AFTER planes_pago,
  ADD COLUMN interes DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER cantidad_cuotas,
  ADD COLUMN bonificacion_importe DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER interes,
  ADD COLUMN bonificacion_porcentaje DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER bonificacion_importe,
  ADD COLUMN importe_financiado DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER bonificacion_porcentaje,
  ADD COLUMN valor_cuota DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER importe_financiado,
  MODIFY COLUMN estado ENUM('ACTIVA','VENCIDA','CONVERTIDA','CANCELADA') NOT NULL DEFAULT 'ACTIVA',
  ADD KEY ix_reservas_plan (planes_pago),
  ADD CONSTRAINT fk_reservas_plan FOREIGN KEY (planes_pago)
    REFERENCES planes_pago(id) ON DELETE RESTRICT;
