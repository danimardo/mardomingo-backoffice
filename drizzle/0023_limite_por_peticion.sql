-- Límite de cargo por petición (spec 008): columna nueva `ai_operations.limit_absorbed_micro`, lo que supera `maxChargeMicro` y
-- asume el propietario. Solo añade: no recrea la tabla ni toca ninguna fila existente (quedan en 0).
-- Generada con `pnpm db:generate`; sustituida a mano la recreación de la tabla que proponía drizzle-kit por un ADD COLUMN con la
-- misma restricción (docs/operaciones/migraciones.md).
ALTER TABLE `ai_operations` ADD `limit_absorbed_micro` integer DEFAULT 0 NOT NULL CONSTRAINT "ai_operations_limit_absorbed_non_negative" CHECK("limit_absorbed_micro" >= 0);
