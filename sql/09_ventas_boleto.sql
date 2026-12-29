-- Boleto adjunto opcional por venta (URL del archivo subido).
-- El script es idempotente: se puede ejecutar más de una vez.

SET @col_existe = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'ventas'
    AND COLUMN_NAME = 'boleto_url'
);
SET @sql = IF(
  @col_existe = 0,
  'ALTER TABLE ventas ADD COLUMN boleto_url VARCHAR(500) NULL AFTER fecha_boleto',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
