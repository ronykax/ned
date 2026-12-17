CREATE TABLE `jobs` (
	`id` text PRIMARY KEY,
	`channel` text NOT NULL,
	`prompt` text NOT NULL,
	`every_ms` integer,
	`run_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`chat_id` text NOT NULL,
	`message` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `messages_chat_id_idx` ON `messages` (`chat_id`);