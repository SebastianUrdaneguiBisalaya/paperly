-- Models and their prices (USD per 1M tokens, Standard tier) as of 2026-11-24.
-- OpenAI: https://developers.openai.com/api/docs/pricing (long context: input over 272K tokens).
-- Groq: https://groq.com/blog/gpt-oss-improvements-prompt-caching-and-lower-pricing
-- To change a price later, insert a new model_prices row with its effective_from; never update rows.
INSERT INTO "ai_models" ("id", "provider", "capabilities") VALUES
	('openai/gpt-oss-20b', 'groq', '{chat}'),
	('openai/gpt-oss-120b', 'groq', '{chat}'),
	('gpt-6-luna', 'openai', '{chat,vision,structured_output}'),
	('gpt-6.1-terra', 'openai', '{chat,vision}'),
	('gpt-6.2-sol', 'openai', '{structured_output}'),
	('text-embedding-3-small', 'openai', '{embedding}')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "model_prices" (
	"model_id", "input_usd_per_1m", "cached_input_usd_per_1m", "output_usd_per_1m",
	"long_context_threshold_tokens", "long_context_input_usd_per_1m", "long_context_cached_input_usd_per_1m", "long_context_output_usd_per_1m",
	"effective_from"
) VALUES
	('openai/gpt-oss-20b', 0.075, 0.0375, 0.30, NULL, NULL, NULL, NULL, '2026-11-24T00:00:00Z'),
	('openai/gpt-oss-120b', 0.15, 0.075, 0.60, NULL, NULL, NULL, NULL, '2026-11-24T00:00:00Z'),
	('gpt-6-luna', 0.10, 0.01, 0.50, 272000, 0.20, 0.02, 0.75, '2026-11-24T00:00:00Z'),
	('gpt-6.1-terra', 1.00, 0.05, 5.00, 272000, 2.00, 0.10, 7.50, '2026-11-24T00:00:00Z'),
	('gpt-6.2-sol', 2.00, 0.10, 10.00, 272000, 4.00, 0.20, 15.00, '2026-11-24T00:00:00Z'),
	('text-embedding-3-small', 0.02, 0, 0, NULL, NULL, NULL, NULL, '2026-11-24T00:00:00Z')
ON CONFLICT ("model_id", "effective_from") DO NOTHING;
