-- Contenido administrable por idioma (spec 007, lote 5): columna `translations` en cuatro tablas. Solo añade: no recrea ninguna
-- tabla ni toca ninguna fila existente (quedan en '{}', es decir, solo español).
-- Generada con `pnpm db:generate`; sustituida a mano la recreación de las tablas que proponía drizzle-kit por un ADD COLUMN con la
-- misma restricción (docs/operaciones/migraciones.md).
ALTER TABLE `announcements` ADD `translations` text DEFAULT '{}' NOT NULL CONSTRAINT "announcements_translations_json" CHECK(json_valid("translations"));--> statement-breakpoint
ALTER TABLE `app_operations` ADD `translations` text DEFAULT '{}' NOT NULL CONSTRAINT "app_operations_translations_json" CHECK(json_valid("translations"));--> statement-breakpoint
ALTER TABLE `apps` ADD `translations` text DEFAULT '{}' NOT NULL CONSTRAINT "apps_translations_json" CHECK(json_valid("translations"));--> statement-breakpoint
ALTER TABLE `packs` ADD `translations` text DEFAULT '{}' NOT NULL CONSTRAINT "packs_translations_json" CHECK(json_valid("translations"));
