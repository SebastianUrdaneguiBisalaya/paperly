#!/usr/bin/env bash
# Self-hosts Paperly with Docker. Run it from anywhere; it works in the repository root.
# Usage: scripts/paperly.sh <command>   (scripts/paperly.sh help lists the commands)
set -euo pipefail

cd "$(dirname "$0")/.."

# Trigger.dev CLI version, the same as `@trigger.dev/sdk` in the repository.
TRIGGER_CLI="trigger.dev@4.8.10"

# Variables every instance needs; `check` stops if one is empty.
REQUIRED=(
	DATABASE_URL DATABASE_DIRECT_URL
	BETTER_AUTH_SECRET BETTER_AUTH_URL
	AWS_REGION AWS_S3_BUCKET AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
	OPENAI_API_KEY GROQ_API_KEY
	RESEND_API_KEY MAILING_FROM
	UPSTASH_REDIS_REST_URL UPSTASH_REDIS_REST_TOKEN
	TRIGGER_PROJECT_REF TRIGGER_SECRET_KEY
)

usage() {
	cat <<'USAGE'
Usage: scripts/paperly.sh <command>

  check         Check Docker and that .env has every required variable
  migrate       Apply the database migrations (enables pgvector on the first run)
  deploy-tasks  Deploy the background tasks to your Trigger.dev project (prod)
  up            Build and start Paperly on http://localhost:3000
  down          Stop Paperly
  logs          Follow the logs of the web app
  update        Pull the latest code, migrate, deploy the tasks and restart

First install: check, migrate, deploy-tasks, up.
USAGE
}

# The value of a variable in .env (last definition wins), without surrounding quotes.
env_value() {
	local line
	line="$(grep -E "^[[:space:]]*$1=" .env | tail -n 1 || true)"
	line="${line#*=}"
	line="${line%\"}"
	line="${line#\"}"
	line="${line%\'}"
	line="${line#\'}"
	printf '%s' "$line"
}

check() {
	command -v docker >/dev/null 2>&1 || { echo "Docker is not installed: https://docs.docker.com/get-docker/" >&2; exit 1; }
	docker compose version >/dev/null 2>&1 || { echo "Docker Compose v2 is required (docker compose)." >&2; exit 1; }
	[[ -f .env ]] || { echo "No .env: copy .env.example to .env and fill it in." >&2; exit 1; }

	local missing=()
	for name in "${REQUIRED[@]}"; do
		[[ -n "$(env_value "$name")" ]] || missing+=("$name")
	done
	if ((${#missing[@]} > 0)); then
		echo "Missing in .env: ${missing[*]}" >&2
		exit 1
	fi

	local secret
	secret="$(env_value BETTER_AUTH_SECRET)"
	if ((${#secret} < 32)); then
		echo "BETTER_AUTH_SECRET must be at least 32 characters (openssl rand -base64 32)." >&2
		exit 1
	fi
	if [[ "$(env_value TRIGGER_SECRET_KEY)" != tr_prod_* ]]; then
		echo "TRIGGER_SECRET_KEY must be the Production secret key of your Trigger.dev project (tr_prod_...)." >&2
		exit 1
	fi
	echo "Configuration OK."
}

migrate() {
	check
	docker compose run --rm --build tools bun run db:migrate
}

deploy_tasks() {
	check
	# The CLI authenticates with TRIGGER_ACCESS_TOKEN; the Production secret key deploys to prod.
	docker compose run --rm --build tools sh -c "TRIGGER_ACCESS_TOKEN=\"\$TRIGGER_SECRET_KEY\" bunx $TRIGGER_CLI deploy --env prod --skip-update-check"
}

up() {
	check
	docker compose up -d --build web
	echo "Paperly is starting on http://localhost:3000 (scripts/paperly.sh logs to follow it)."
}

update() {
	git pull --ff-only
	migrate
	deploy_tasks
	up
}

case "${1:-help}" in
	check) check ;;
	migrate) migrate ;;
	deploy-tasks) deploy_tasks ;;
	up) up ;;
	down) docker compose down ;;
	logs) docker compose logs -f web ;;
	update) update ;;
	help | -h | --help) usage ;;
	*)
		usage >&2
		exit 1
		;;
esac
