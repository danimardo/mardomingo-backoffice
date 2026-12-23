CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text,
	`message` text,
	`locale` text DEFAULT 'es' NOT NULL,
	`token_hash` text,
	`amount_micro` integer NOT NULL,
	`expiry_days` integer,
	`no_daily_cap` integer DEFAULT false NOT NULL,
	`reason` text,
	`revoke_reason` text,
	`admin_id` text NOT NULL,
	`status` text NOT NULL,
	`send_status` text NOT NULL,
	`send_count` integer DEFAULT 1 NOT NULL,
	`form_key` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_sent_at` integer NOT NULL,
	`link_expires_at` integer NOT NULL,
	`resolved_at` integer,
	`user_id` text,
	FOREIGN KEY (`admin_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "invitations_status_enum" CHECK("status" IN ('pending', 'expired', 'revoked', 'accepted')),
	CONSTRAINT "invitations_send_status_enum" CHECK("send_status" IN ('sending', 'sent', 'failed')),
	CONSTRAINT "invitations_amount_non_negative" CHECK("amount_micro" >= 0),
	CONSTRAINT "invitations_expiry_days_range" CHECK("expiry_days" IS NULL OR "expiry_days" BETWEEN 1 AND 365),
	CONSTRAINT "invitations_send_count_positive" CHECK("send_count" >= 1),
	CONSTRAINT "invitations_no_daily_cap_bool" CHECK("no_daily_cap" IN (0, 1)),
	CONSTRAINT "invitations_user_only_accepted" CHECK("user_id" IS NULL OR "status" = 'accepted')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_hash_unique` ON `invitations` (`token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_form_key_unique` ON `invitations` (`form_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_pending_email_unique` ON `invitations` (`email`) WHERE "status" = 'pending' AND "email" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `invitations_created_idx` ON `invitations` (`created_at`);--> statement-breakpoint
CREATE INDEX `invitations_status_link_idx` ON `invitations` (`status`,`link_expires_at`);--> statement-breakpoint
CREATE INDEX `invitations_user_idx` ON `invitations` (`user_id`);--> statement-breakpoint
CREATE TABLE `daily_cap_exemptions` (
	`user_id` text PRIMARY KEY NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `gift_buckets` (
	`bucket_id` text PRIMARY KEY NOT NULL,
	`invitation_id` text NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	FOREIGN KEY (`bucket_id`) REFERENCES `credit_buckets`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gift_buckets_invitation_id_unique` ON `gift_buckets` (`invitation_id`);