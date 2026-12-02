.DEFAULT_GOAL := help
.PHONY: help install dev-web dev-www dev-trigger test typecheck lint format check clean

help: ## List available targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

install: ## Install all workspace dependencies
	bun install

dev-web: ## Run the web app (Next dev server, :3000)
	bun run dev:web

dev-www: ## Run the public site (landing page, Next dev server, :3001)
	bun run dev:www

dev-trigger: ## Run the Trigger.dev dev server (keep it running next to dev-web)
	bun run dev:trigger

build: ## Build every app
	bun run build

test: ## Run all tests (bun test)
	bun run test

typecheck: ## Type-check every app
	bun run typecheck

lint: ## Lint and check formatting (no writes)
	bun run lint

format: ## Format all files
	bun run format

check: ## Lint, format and organize imports (writes fixes)
	bun run check

clean: ## Remove build outputs and caches
	rm -rf apps/*/dist apps/*/out apps/*/.next apps/*/release apps/*/*.tsbuildinfo