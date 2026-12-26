CREATE TABLE `currency_rates` (
	`currency` text PRIMARY KEY NOT NULL,
	`rate_ppm` integer NOT NULL,
	`ecb_date` text NOT NULL,
	`fetched_at` integer NOT NULL,
	CONSTRAINT "currency_rates_currency_form" CHECK("currency" GLOB '[A-Z][A-Z][A-Z]'),
	CONSTRAINT "currency_rates_rate_positive" CHECK(typeof("rate_ppm") = 'integer' AND "rate_ppm" > 0),
	CONSTRAINT "currency_rates_ecb_date_format" CHECK("ecb_date" GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
);
