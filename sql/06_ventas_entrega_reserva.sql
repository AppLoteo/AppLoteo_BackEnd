-- Agrega entrega, interés y vínculo con la reserva de origen a las ventas.
-- El script es idempotente: se puede ejecutar más de una vez.

SET @entrega_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND COLUMN_NAME = 'entrega'
);
SET @sql = IF(
  @entrega_existe = 0,
  'ALTER TABLE ventas ADD COLUMN entrega DECIMAL(16,2) NOT NULL DEFAULT 0 AFTER anticipo',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @interes_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND COLUMN_NAME = 'interes'
);
SET @sql = IF(
  @interes_existe = 0,
  'ALTER TABLE ventas ADD COLUMN interes DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER cantidad_cuotas',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @reserva_id_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND COLUMN_NAME = 'reserva_id'
);
SET @sql = IF(
  @reserva_id_existe = 0,
  'ALTER TABLE ventas ADD COLUMN reserva_id INT NULL AFTER lote_id',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @ix_reserva_existe = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND INDEX_NAME = 'ix_ventas_reserva'
);
SET @sql = IF(
  @ix_reserva_existe = 0,
  'ALTER TABLE ventas ADD KEY ix_ventas_reserva (reserva_id)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_reserva_existe = (
  SELECT COUNT(*)
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND CONSTRAINT_NAME = 'fk_ventas_reserva'
    AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @sql = IF(
  @fk_reserva_existe = 0,
  'ALTER TABLE ventas ADD CONSTRAINT fk_ventas_reserva FOREIGN KEY (reserva_id) REFERENCES reservas(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
