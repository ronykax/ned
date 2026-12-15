CREATE TABLE `mcp_servers` (
	`name` text PRIMARY KEY,
	`url` text NOT NULL,
	`headers` text,
	`client_information` text,
	`tokens` text,
	`code_verifier` text
);
