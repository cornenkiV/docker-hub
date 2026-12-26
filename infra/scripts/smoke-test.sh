#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

BASE_URL="${BASE_URL:-http://localhost:${HTTP_PORT:-80}}"
PROBE="smoke-$(date +%s)"
failures=0

pass() {
  printf 'ok    %s\n' "$1"
}

fail() {
  printf 'FAIL  %s\n' "$1"
  failures=$((failures + 1))
}

request() {
  curl -s -o /dev/null -w '%{http_code} %{content_type}' "$BASE_URL$1" || true
}

expect_response() {
  local path="$1" expected="$2" actual
  actual="$(request "$path")"
  if [[ "$actual" == "$expected"* ]]; then
    pass "GET $path -> $actual"
  else
    fail "GET $path -> '$actual', expected '$expected'"
  fi
}

api_healthy() {
  curl -s "$BASE_URL/api/health" 2>/dev/null | grep -q '"status":"ok"'
}

wait_until() {
  local tries=30
  until "$@"; do
    tries=$((tries - 1))
    if ((tries == 0)); then
      return 1
    fi
    sleep 1
  done
}

sql() {
  docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "$1"' sh "$1"
}

redis() {
  docker compose exec -T redis redis-cli "$@"
}

cleanup() {
  sql 'drop table if exists smoke_probe' >/dev/null 2>&1 || true
  redis DEL smoke:probe >/dev/null 2>&1 || true
}

echo "Smoke test against $BASE_URL"

expect_response / '200 text/html'
expect_response /smoke/deep/route '200 text/html'

index_html="$(curl -s "$BASE_URL/" || true)"
deep_html="$(curl -s "$BASE_URL/smoke/deep/route" || true)"
if [[ "$index_html" == *'id="root"'* && "$deep_html" == "$index_html" ]]; then
  pass 'deep route serves index.html'
else
  fail 'deep route does not serve index.html'
fi

script_path="$(grep -oE '/assets/[^"]+\.js' <<<"$index_html" | head -n 1 || true)"
if [[ -n "$script_path" ]]; then
  expect_response "$script_path" '200 application/javascript'
else
  fail 'index.html has no script under /assets'
fi

if api_healthy; then
  pass 'GET /api/health -> status ok'
else
  fail 'GET /api/health does not report status ok'
fi

expect_response /api/smoke-missing '404 application/json'

for target in postgres:5432 redis:6379 api:3000; do
  published="$(docker compose port "${target%%:*}" "${target##*:}" 2>/dev/null || true)"
  if [[ -z "$published" || "$published" == *:0 ]]; then
    pass "$target is not published on the host"
  else
    fail "$target is published on the host as $published"
  fi
done

trap cleanup EXIT
sql 'create table if not exists smoke_probe (value text)' >/dev/null
sql "insert into smoke_probe values ('$PROBE')" >/dev/null
redis SET smoke:probe "$PROBE" >/dev/null

echo 'Restarting containers'
docker compose restart >/dev/null 2>&1
docker compose up -d --wait >/dev/null 2>&1

if wait_until api_healthy; then
  pass 'api is healthy after restart'
else
  fail 'api is not healthy after restart'
fi

if [[ "$(sql 'select value from smoke_probe' || true)" == "$PROBE" ]]; then
  pass 'postgres data survives restart'
else
  fail 'postgres data is lost after restart'
fi

if [[ "$(redis GET smoke:probe || true)" == "$PROBE" ]]; then
  pass 'redis data survives restart'
else
  fail 'redis data is lost after restart'
fi

if ((failures > 0)); then
  echo "$failures check(s) failed"
  exit 1
fi

echo 'All checks passed'
