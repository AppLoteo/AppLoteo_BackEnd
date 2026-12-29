-- Reemplaza el estado de lote LIBRE por DISPONIBLE.
-- El script es idempotente: se puede ejecutar más de una vez.

SET @estado_tipo = (
  SELECT COLUMN_TYPE
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'lotes'
    AND COLUMN_NAME = 'estado'
);

SET @sql = IF(
  @estado_tipo IS NOT NULL AND @estado_tipo NOT LIKE '%DISPONIBLE%',
  'ALTER TABLE lotes MODIFY COLUMN estado ENUM(''LIBRE'',''DISPONIBLE'',''RESERVADO'',''VENDIDO'') NOT NULL DEFAULT ''LIBRE''',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE lotes SET estado = 'DISPONIBLE' WHERE estado = 'LIBRE';

SET @estado_tipo = (
  SELECT COLUMN_TYPE
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'lotes'
    AND COLUMN_NAME = 'estado'
);

SET @sql = IF(
  @estado_tipo IS NOT NULL AND @estado_tipo LIKE '%LIBRE%',
  'ALTER TABLE lotes MODIFY COLUMN estado ENUM(''DISPONIBLE'',''RESERVADO'',''VENDIDO'') NOT NULL DEFAULT ''DISPONIBLE''',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
