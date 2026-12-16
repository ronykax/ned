CREATE TABLE `mcp_event_subscriptions` (
	`key` text PRIMARY KEY,
	`id` text UNIQUE,
	`server_name` text NOT NULL,
	`prompt` text NOT NULL,
	`channel` text NOT NULL,
	`subscription` text NOT NULL,
	CONSTRAINT `fk_mcp_event_subscriptions_server_name_mcp_servers_name_fk` FOREIGN KEY (`server_name`) REFERENCES `mcp_servers`(`name`) ON DELETE CASCADE
);
