-- Voz de LexVox (spec 002, fase 3; ADR 0012): amplía `app_operations.kind` con `speech`, añade `app_operations.speech_config` (con su
-- restricción de coherencia con el tipo), amplía `ai_operations.provider` con `gemini` y `openai` y añade `ai_operations.characters`.
-- Recrea las dos tablas (SQLite no altera un CHECK). Las filas existentes se copian tal cual: `speech_config` y `characters` quedan nulas.
-- Generada con drizzle-kit; corregidos a mano (1) el INSERT, que copiaba las columnas nuevas de la tabla antigua (no existen) y
-- (2) el PRAGMA foreign_keys=ON intermedio: con las claves foráneas activas, borrar `app_operations` con operaciones de IA
-- fallaría por ON DELETE restrict. Un solo bloque con las claves desactivadas y `foreign_key_check` al final (docs/operaciones/migraciones.md).
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_ai_operations` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`app_id` text NOT NULL,
	`session_id` text,
	`app_operation_id` text NOT NULL,
	`prompt_template_id` text,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`idempotency_key` text,
	`provider` text,
	`model` text,
	`used_fallback` integer DEFAULT false NOT NULL,
	`input_tokens` integer,
	`output_tokens` integer,
	`audio_ms` integer,
	`characters` integer,
	`cost_micro_usd` integer DEFAULT 0 NOT NULL,
	`cost_estimated` integer DEFAULT false NOT NULL,
	`fx_rate_id` text,
	`hold_micro` integer,
	`charged_micro` integer DEFAULT 0 NOT NULL,
	`absorbed_micro` integer DEFAULT 0 NOT NULL,
	`absorbed_reason` text,
	`truncated` integer DEFAULT false NOT NULL,
	`flagged` integer DEFAULT false NOT NULL,
	`duration_ms` integer,
	`app_version` text,
	`error_code` text,
	`provider_generation_id` text,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	`completed_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`app_id`) REFERENCES `apps`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`session_id`) REFERENCES `session`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`app_operation_id`) REFERENCES `app_operations`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`prompt_template_id`) REFERENCES `prompt_templates`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`fx_rate_id`) REFERENCES `fx_rates`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "ai_operations_status_enum" CHECK("status" IN ('in_progress', 'ok', 'provider_error', 'cancelled', 'undelivered', 'interrupted', 'rejected')),
	CONSTRAINT "ai_operations_provider_enum" CHECK("provider" IN ('mistral', 'openrouter', 'gemini', 'openai')),
	CONSTRAINT "ai_operations_absorbed_reason_enum" CHECK("absorbed_reason" IN ('undelivered_replay', 'debt_cap')),
	CONSTRAINT "ai_operations_charged_non_negative" CHECK("charged_micro" >= 0),
	CONSTRAINT "ai_operations_absorbed_non_negative" CHECK("absorbed_micro" >= 0),
	CONSTRAINT "ai_operations_hold_positive" CHECK("hold_micro" IS NULL OR "hold_micro" > 0),
	CONSTRAINT "ai_operations_absorbed_reason_matches_amount" CHECK(("absorbed_micro" = 0) = ("absorbed_reason" IS NULL)),
	CONSTRAINT "ai_operations_unbilled_statuses" CHECK("status" NOT IN ('in_progress', 'rejected', 'interrupted', 'cancelled', 'provider_error') OR "charged_micro" = 0),
	CONSTRAINT "ai_operations_rejected_has_no_hold_or_provider" CHECK("status" <> 'rejected' OR ("hold_micro" IS NULL AND "provider" IS NULL)),
	CONSTRAINT "ai_operations_in_progress_has_no_completion" CHECK(("status" = 'in_progress') = ("completed_at" IS NULL)),
	CONSTRAINT "ai_operations_used_fallback_bool" CHECK("used_fallback" IN (0, 1)),
	CONSTRAINT "ai_operations_cost_estimated_bool" CHECK("cost_estimated" IN (0, 1)),
	CONSTRAINT "ai_operations_truncated_bool" CHECK("truncated" IN (0, 1)),
	CONSTRAINT "ai_operations_flagged_bool" CHECK("flagged" IN (0, 1))
);
--> statement-breakpoint
INSERT INTO `__new_ai_operations`("id", "user_id", "app_id", "session_id", "app_operation_id", "prompt_template_id", "status", "idempotency_key", "provider", "model", "used_fallback", "input_tokens", "output_tokens", "audio_ms", "cost_micro_usd", "cost_estimated", "fx_rate_id", "hold_micro", "charged_micro", "absorbed_micro", "absorbed_reason", "truncated", "flagged", "duration_ms", "app_version", "error_code", "provider_generation_id", "created_at", "completed_at") SELECT "id", "user_id", "app_id", "session_id", "app_operation_id", "prompt_template_id", "status", "idempotency_key", "provider", "model", "used_fallback", "input_tokens", "output_tokens", "audio_ms", "cost_micro_usd", "cost_estimated", "fx_rate_id", "hold_micro", "charged_micro", "absorbed_micro", "absorbed_reason", "truncated", "flagged", "duration_ms", "app_version", "error_code", "provider_generation_id", "created_at", "completed_at" FROM `ai_operations`;--> statement-breakpoint
DROP TABLE `ai_operations`;--> statement-breakpoint
ALTER TABLE `__new_ai_operations` RENAME TO `ai_operations`;--> statement-breakpoint
CREATE UNIQUE INDEX `ai_operations_inflight_idempotency_unique` ON `ai_operations` (`user_id`,`idempotency_key`) WHERE "idempotency_key" IS NOT NULL AND "status" = 'in_progress';--> statement-breakpoint
CREATE INDEX `ai_operations_idempotency_window_idx` ON `ai_operations` (`user_id`,`idempotency_key`,`created_at`) WHERE "idempotency_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `ai_operations_user_created_idx` ON `ai_operations` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_operations_app_created_idx` ON `ai_operations` (`app_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `ai_operations_created_idx` ON `ai_operations` (`created_at`);--> statement-breakpoint
CREATE INDEX `ai_operations_in_progress_idx` ON `ai_operations` (`status`) WHERE "status" = 'in_progress';--> statement-breakpoint
CREATE INDEX `ai_operations_flagged_idx` ON `ai_operations` (`user_id`,`created_at`) WHERE "flagged" = 1;--> statement-breakpoint
CREATE TABLE `__new_app_operations` (
	`id` text PRIMARY KEY NOT NULL,
	`app_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`mode` text DEFAULT 'libre' NOT NULL,
	`model` text,
	`fallback_models` text DEFAULT '[]' NOT NULL,
	`preferred_provider` text,
	`margin_override_ppm` integer,
	`temperature_milli` integer DEFAULT 700 NOT NULL,
	`max_output_tokens` integer,
	`max_cost_micro` integer NOT NULL,
	`estimated_max_cost_micro_usd` integer,
	`timeout_ms` integer NOT NULL,
	`capabilities` text NOT NULL,
	`limits` text DEFAULT '{}' NOT NULL,
	`transcription_config` text,
	`speech_config` text,
	`group_label` text,
	`active` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	`updated_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	FOREIGN KEY (`app_id`) REFERENCES `apps`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "app_operations_kind_enum" CHECK("kind" IN ('chat', 'transcription', 'image', 'speech')),
	CONSTRAINT "app_operations_mode_enum" CHECK("mode" IN ('libre', 'plantilla')),
	CONSTRAINT "app_operations_active_bool" CHECK("active" IN (0, 1)),
	CONSTRAINT "app_operations_max_cost_positive" CHECK("max_cost_micro" > 0),
	CONSTRAINT "app_operations_margin_min" CHECK("margin_override_ppm" IS NULL OR "margin_override_ppm" >= 1000000),
	CONSTRAINT "app_operations_temperature_range" CHECK("temperature_milli" BETWEEN 0 AND 2000),
	CONSTRAINT "app_operations_timeout_positive" CHECK("timeout_ms" > 0),
	CONSTRAINT "app_operations_speech_config_matches_kind" CHECK(("kind" = 'speech') = ("speech_config" IS NOT NULL)),
	CONSTRAINT "app_operations_transcription_config_matches_kind" CHECK(("kind" = 'transcription') = ("transcription_config" IS NOT NULL)),
	CONSTRAINT "app_operations_active_needs_model" CHECK("active" = 0 OR "kind" = 'transcription' OR "model" IS NOT NULL),
	CONSTRAINT "app_operations_chat_needs_max_output" CHECK("kind" <> 'chat' OR "max_output_tokens" > 0),
	CONSTRAINT "app_operations_estimated_cost_non_negative" CHECK("estimated_max_cost_micro_usd" IS NULL OR "estimated_max_cost_micro_usd" >= 0),
	CONSTRAINT "app_operations_fallback_models_json" CHECK(json_valid("fallback_models")),
	CONSTRAINT "app_operations_capabilities_json" CHECK(json_valid("capabilities")),
	CONSTRAINT "app_operations_limits_json" CHECK(json_valid("limits"))
);
--> statement-breakpoint
INSERT INTO `__new_app_operations`("id", "app_id", "key", "name", "kind", "mode", "model", "fallback_models", "preferred_provider", "margin_override_ppm", "temperature_milli", "max_output_tokens", "max_cost_micro", "estimated_max_cost_micro_usd", "timeout_ms", "capabilities", "limits", "transcription_config", "group_label", "active", "created_at", "updated_at") SELECT "id", "app_id", "key", "name", "kind", "mode", "model", "fallback_models", "preferred_provider", "margin_override_ppm", "temperature_milli", "max_output_tokens", "max_cost_micro", "estimated_max_cost_micro_usd", "timeout_ms", "capabilities", "limits", "transcription_config", "group_label", "active", "created_at", "updated_at" FROM `app_operations`;--> statement-breakpoint
DROP TABLE `app_operations`;--> statement-breakpoint
ALTER TABLE `__new_app_operations` RENAME TO `app_operations`;--> statement-breakpoint
CREATE UNIQUE INDEX `app_operations_app_key_unique` ON `app_operations` (`app_id`,`key`);--> statement-breakpoint
CREATE INDEX `app_operations_group_idx` ON `app_operations` (`app_id`,`group_label`);
--> statement-breakpoint
PRAGMA foreign_keys=ON;
