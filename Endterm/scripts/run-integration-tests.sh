#!/bin/sh
# Starts a separate, disposable copy of the application (project "lockerhub-e2e", port 8081),
# runs the Postman collection and the Playwright scenarios against it, and removes it again.
# The normal "lockerhub" containers and data are not touched.
#
#   ./scripts/run-integration-tests.sh
#   SCREENSHOTS=1 ./scripts/run-integration-tests.sh   # also refresh docs/screenshots
set -eu
cd "$(dirname "$0")/.."

random() { od -An -N16 -tx1 /dev/urandom | tr -d ' \n'; }

# Every credential is random and exists only during this run
export COMPOSE_PROJECT_NAME=lockerhub-e2e APP_PORT="${E2E_PORT:-8081}" COOKIE_SECURE=false
POSTGRES_PASSWORD=$(random)
ADMIN_EMAIL="admin-$(random)@example.com"
ADMIN_PASSWORD=$(random)
ADMIN_FULL_NAME="Test Administrator"
export POSTGRES_PASSWORD ADMIN_EMAIL ADMIN_PASSWORD ADMIN_FULL_NAME

trap 'docker compose down --volumes' EXIT
docker compose up --build --detach --wait
docker compose exec -T backend python -m scripts.seed
docker compose exec -T -e ADMIN_EMAIL -e ADMIN_PASSWORD -e ADMIN_FULL_NAME backend python -m scripts.create_admin

echo "== Postman collection (Newman) =="
docker run --rm --network lockerhub-e2e_default -v "$PWD/postman:/etc/newman:ro" postman/newman:alpine \
  run LockerHub.postman_collection.json -e LockerHub.postman_environment.json \
  --env-var base_url=http://frontend/api \
  --env-var "admin_email=$ADMIN_EMAIL" --env-var "admin_password=$ADMIN_PASSWORD"

echo "== End-to-end tests (Playwright) =="
# The image version must match @playwright/test in frontend/package-lock.json
docker run --rm --init --ipc=host --network lockerhub-e2e_default \
  -v "$PWD/frontend:/app" -v /app/node_modules -v "$PWD/docs:/docs" -w /app \
  -e BASE_URL=http://frontend -e ADMIN_EMAIL -e ADMIN_PASSWORD \
  -e SCREENSHOTS="${SCREENSHOTS:-}" -e SCREENSHOTS_DIR=/docs/screenshots \
  mcr.microsoft.com/playwright:v1.66.0-noble sh -c "npm ci --no-fund --no-audit && npx playwright test"
