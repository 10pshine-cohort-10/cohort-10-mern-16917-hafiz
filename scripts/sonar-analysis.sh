#!/usr/bin/env bash
# Runs both test suites with coverage and sends the results to SonarQube.
# Usage: SONAR_TOKEN=<token> bash scripts/sonar-analysis.sh
set -euo pipefail

: "${SONAR_TOKEN:?Set SONAR_TOKEN to a token generated in SonarQube (My Account > Security).}"
SONAR_HOST_URL="${SONAR_HOST_URL:-http://localhost:9000}"

(cd backend && npm run coverage)
(cd frontend && npm run coverage)

# Each report uses paths relative to its own folder; SonarQube needs them relative to the repository root.
mkdir -p coverage
sed 's#^SF:#SF:backend/#' backend/coverage/lcov.info > coverage/backend-lcov.info
sed 's#^SF:#SF:frontend/#' frontend/coverage/lcov.info > coverage/frontend-lcov.info

npx --yes @sonar/scan -Dsonar.host.url="$SONAR_HOST_URL" -Dsonar.token="$SONAR_TOKEN"
