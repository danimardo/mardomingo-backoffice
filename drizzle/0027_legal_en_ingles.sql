CREATE TABLE `legal_translations` (
	`id` text PRIMARY KEY NOT NULL,
	`legal_document_id` text NOT NULL,
	`locale` text NOT NULL,
	`content` text NOT NULL,
	`content_hash` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	FOREIGN KEY (`legal_document_id`) REFERENCES `legal_documents`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "legal_translations_locale_enum" CHECK("locale" IN ('en'))
);
--> statement-breakpoint
CREATE INDEX `legal_translations_document_idx` ON `legal_translations` (`legal_document_id`,`locale`,`created_at`);--> statement-breakpoint
ALTER TABLE `terms_acceptances` ADD `locale` text;--> statement-breakpoint
CREATE TRIGGER `legal_translations_no_update` BEFORE UPDATE ON `legal_translations` BEGIN SELECT RAISE(ABORT, 'legal_translations is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `legal_translations_no_delete` BEFORE DELETE ON `legal_translations` BEGIN SELECT RAISE(ABORT, 'legal_translations is append-only'); END;
