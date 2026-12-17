CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_slug_unique` ON `categories` (`slug`);--> statement-breakpoint
CREATE TABLE `episode_favorites` (
	`user_id` text NOT NULL,
	`episode_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `episode_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `episodes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `episode_favorites_user_created_idx` ON `episode_favorites` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `episodes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`show_id` integer NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`audio_kind` text NOT NULL,
	`audio_source` text NOT NULL,
	`mime_type` text,
	`size_bytes` integer,
	`duration_seconds` integer DEFAULT 0 NOT NULL,
	`published_at` integer NOT NULL,
	`artwork_url` text,
	`episode_number` integer,
	`guid` text,
	`license` text,
	`attribution` text,
	`created_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`show_id`) REFERENCES `shows`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "episodes_audio_kind_valid" CHECK("episodes"."audio_kind" in ('r2', 'external')),
	CONSTRAINT "episodes_audio_source_not_blank" CHECK(length(trim("episodes"."audio_source")) > 0),
	CONSTRAINT "episodes_duration_non_negative" CHECK("episodes"."duration_seconds" >= 0),
	CONSTRAINT "episodes_title_not_blank" CHECK(length(trim("episodes"."title")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `episodes_slug_unique` ON `episodes` (`slug`);--> statement-breakpoint
CREATE INDEX `episodes_published_at_idx` ON `episodes` (`published_at`);--> statement-breakpoint
CREATE INDEX `episodes_show_published_idx` ON `episodes` (`show_id`,`published_at`);--> statement-breakpoint
CREATE INDEX `episodes_created_by_idx` ON `episodes` (`created_by`);--> statement-breakpoint
CREATE UNIQUE INDEX `episodes_show_guid_idx` ON `episodes` (`show_id`,`guid`);--> statement-breakpoint
CREATE TABLE `playback_progress` (
	`user_id` text NOT NULL,
	`episode_id` integer NOT NULL,
	`position_seconds` real DEFAULT 0 NOT NULL,
	`duration_seconds` integer DEFAULT 0 NOT NULL,
	`completed` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `episode_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `episodes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "playback_position_non_negative" CHECK("playback_progress"."position_seconds" >= 0),
	CONSTRAINT "playback_duration_non_negative" CHECK("playback_progress"."duration_seconds" >= 0)
);
--> statement-breakpoint
CREATE INDEX `playback_progress_user_updated_idx` ON `playback_progress` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE TABLE `queue_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`episode_id` integer NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`added_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episode_id`) REFERENCES `episodes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `queue_items_user_episode_idx` ON `queue_items` (`user_id`,`episode_id`);--> statement-breakpoint
CREATE INDEX `queue_items_user_position_idx` ON `queue_items` (`user_id`,`position`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `show_categories` (
	`show_id` integer NOT NULL,
	`category_id` integer NOT NULL,
	PRIMARY KEY(`show_id`, `category_id`),
	FOREIGN KEY (`show_id`) REFERENCES `shows`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `show_categories_category_idx` ON `show_categories` (`category_id`);--> statement-breakpoint
CREATE TABLE `show_subscriptions` (
	`user_id` text NOT NULL,
	`show_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `show_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`show_id`) REFERENCES `shows`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `show_subscriptions_user_created_idx` ON `show_subscriptions` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `shows` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`author` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`website` text,
	`feed_url` text,
	`license` text,
	`attribution` text,
	`artwork_url` text,
	`language` text DEFAULT 'en' NOT NULL,
	`explicit` integer DEFAULT false NOT NULL,
	`featured` integer DEFAULT false NOT NULL,
	`created_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "shows_title_not_blank" CHECK(length(trim("shows"."title")) > 0),
	CONSTRAINT "shows_slug_not_blank" CHECK(length(trim("shows"."slug")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shows_slug_unique` ON `shows` (`slug`);--> statement-breakpoint
CREATE INDEX `shows_featured_idx` ON `shows` (`featured`);--> statement-breakpoint
CREATE INDEX `shows_created_by_idx` ON `shows` (`created_by`);--> statement-breakpoint
CREATE TABLE `uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`key` text NOT NULL,
	`r2_upload_id` text NOT NULL,
	`filename` text NOT NULL,
	`content_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`part_size` integer NOT NULL,
	`parts` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'uploading' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "uploads_size_positive" CHECK("uploads"."size_bytes" > 0),
	CONSTRAINT "uploads_part_size_positive" CHECK("uploads"."part_size" > 0),
	CONSTRAINT "uploads_status_valid" CHECK("uploads"."status" in ('uploading', 'completed', 'aborted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uploads_key_unique` ON `uploads` (`key`);--> statement-breakpoint
CREATE INDEX `uploads_user_status_idx` ON `uploads` (`user_id`,`status`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);