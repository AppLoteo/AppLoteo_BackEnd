SET @bonificaciones_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'planes_pago'
    AND COLUMN_NAME = 'bonificaciones'
);
SET @sql = IF(
  @bonificaciones_existe = 0,
  'ALTER TABLE planes_pago ADD COLUMN bonificaciones DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER interes',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @anticipo_plan_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'planes_pago'
    AND COLUMN_NAME = 'anticipo'
);
SET @sql = IF(
  @anticipo_plan_existe = 0,
  'ALTER TABLE planes_pago ADD COLUMN anticipo DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER bonificaciones',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @interes_reserva_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'reservas'
    AND COLUMN_NAME = 'importe_interes'
);
SET @sql = IF(
  @interes_reserva_existe = 0,
  'ALTER TABLE reservas ADD COLUMN importe_interes DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER valor_cuota',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @anticipo_reserva_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'reservas'
    AND COLUMN_NAME = 'anticipo'
);
SET @sql = IF(
  @anticipo_reserva_existe = 0,
  'ALTER TABLE reservas ADD COLUMN anticipo DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER importe_interes',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @total_reserva_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'reservas'
    AND COLUMN_NAME = 'importe_total_a_pagar'
);
SET @sql = IF(
  @total_reserva_existe = 0,
  'ALTER TABLE reservas ADD COLUMN importe_total_a_pagar DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER anticipo',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
