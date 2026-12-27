CREATE TABLE `profile_photos` (
	`user_id` text PRIMARY KEY NOT NULL,
	`image` blob NOT NULL,
	`byte_size` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "profile_photos_byte_size" CHECK("byte_size" BETWEEN 1 AND 204800)
);
--> statement-breakpoint
ALTER TABLE `user` ADD `photo_removed_by_admin_at` integer;