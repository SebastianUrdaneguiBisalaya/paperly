INSERT INTO "plans" ("id", "name", "max_workspaces", "max_documents", "max_pages_per_document", "max_bytes_per_file", "monthly_credits")
VALUES ('free', 'Free', 1, 10, 30, 15728640, 300)
ON CONFLICT ("id") DO NOTHING;
