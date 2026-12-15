CREATE TABLE `jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`prompt` text NOT NULL,
	`channel` text NOT NULL,
	`cron` text,
	`runAt` integer NOT NULL
);
