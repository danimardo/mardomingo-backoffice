-- Login de apps de escritorio por el navegador (spec 003; ADR 0013): tabla `oauth_authorizations` y recreación de `auth_rate_limits` con
-- los ámbitos `oauth_authorize` y `oauth_token` (SQLite no altera un CHECK). Las filas de `auth_rate_limits` se copian tal cual.
-- Generada con `pnpm db:generate`; corregido a mano el `PRAGMA foreign_keys=ON` intermedio (`migrateDatabase` ya aplica las migraciones con
-- las claves desactivadas y comprueba `foreign_key_check` al final; docs/operaciones/migraciones.md).
CREATE TABLE `oauth_authorizations` (
	`id` text PRIMARY KEY NOT NULL,
	`request_hash` text NOT NULL,
	`app_id` text NOT NULL,
	`redirect_uri` text NOT NULL,
	`state` text NOT NULL,
	`code_challenge` text NOT NULL,
	`intent` text NOT NULL,
	`device_name` text,
	`user_id` text,
	`status` text NOT NULL,
	`code_hash` text,
	`code_expires_at` integer,
	`expires_at` integer NOT NULL,
	`session_id` text,
	`created_at` integer NOT NULL,
	`redeemed_at` integer,
	FOREIGN KEY (`app_id`) REFERENCES `apps`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "oauth_authorizations_intent_enum" CHECK("intent" IN ('login', 'register')),
	CONSTRAINT "oauth_authorizations_status_enum" CHECK("status" IN ('pending', 'approved', 'denied', 'redeemed', 'revoked'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_authorizations_request_hash_unique` ON `oauth_authorizations` (`request_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_authorizations_code_hash_unique` ON `oauth_authorizations` (`code_hash`);--> statement-breakpoint
CREATE INDEX `oauth_authorizations_expires_idx` ON `oauth_authorizations` (`expires_at`);--> statement-breakpoint
CREATE INDEX `oauth_authorizations_app_created_idx` ON `oauth_authorizations` (`app_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `oauth_authorizations_user_idx` ON `oauth_authorizations` (`user_id`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_auth_rate_limits` (
	`scope` text NOT NULL,
	`ip` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`window_start` integer NOT NULL,
	PRIMARY KEY(`scope`, `ip`),
	CONSTRAINT "auth_rate_limits_scope_enum" CHECK("scope" IN ('login', 'signup', 'resend_verification', 'password_reset', 'email_change', 'oauth_authorize', 'oauth_token')),
	CONSTRAINT "auth_rate_limits_count_non_negative" CHECK("count" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_auth_rate_limits`("scope", "ip", "count", "window_start") SELECT "scope", "ip", "count", "window_start" FROM `auth_rate_limits`;--> statement-breakpoint
DROP TABLE `auth_rate_limits`;--> statement-breakpoint
ALTER TABLE `__new_auth_rate_limits` RENAME TO `auth_rate_limits`;--> statement-breakpoint
CREATE INDEX `auth_rate_limits_window_idx` ON `auth_rate_limits` (`window_start`);