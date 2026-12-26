#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

export MSYS_NO_PATHCONV=1

CERTS_DIR='certs'
KEY_FILE="$CERTS_DIR/registry-token.key"
CERT_FILE="$CERTS_DIR/registry-token.crt"
SUBJECT='/CN=docker-hub-registry-token'
VALID_DAYS=3650

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

force=false
case "$#:${1:-}" in
  0:) ;;
  1:--force) force=true ;;
  *)
    echo "Usage: $0 [--force]" >&2
    exit 2
    ;;
esac

command -v openssl >/dev/null 2>&1 || fail 'openssl is required but was not found'

keys_match() {
  local cert_public_key private_public_key
  cert_public_key="$(openssl x509 -in "$1" -noout -pubkey 2>/dev/null)" || return 1
  private_public_key="$(openssl pkey -in "$2" -pubout 2>/dev/null)" || return 1
  [[ -n "$cert_public_key" && "$cert_public_key" == "$private_public_key" ]]
}

print_summary() {
  echo "Private key: $KEY_FILE"
  echo "Certificate: $CERT_FILE"
  openssl x509 -in "$CERT_FILE" -noout -subject -enddate -fingerprint -sha256
}

for path in "$KEY_FILE" "$CERT_FILE"; do
  if [[ -d "$path" ]]; then
    rmdir "$path" 2>/dev/null ||
      fail "$path is a directory that could not be removed, remove it and run again"
    echo "Removed the empty directory $path that Docker creates when the file is missing"
  fi
done

replacing=false
if [[ -e "$KEY_FILE" || -e "$CERT_FILE" ]]; then
  if [[ "$force" == true ]]; then
    replacing=true
  elif [[ -f "$KEY_FILE" && -f "$CERT_FILE" ]]; then
    keys_match "$CERT_FILE" "$KEY_FILE" ||
      fail "$CERT_FILE does not match $KEY_FILE, run with --force to create a new pair"
    echo 'Registry token keys already exist, run with --force to replace them'
    print_summary
    exit 0
  else
    fail "Only one of $KEY_FILE and $CERT_FILE exists, run with --force to create a new pair"
  fi
fi

mkdir -p "$CERTS_DIR"
umask 077
tmp_key="$(mktemp "$CERTS_DIR/.registry-token.key.XXXXXX")"
tmp_cert="$(mktemp "$CERTS_DIR/.registry-token.crt.XXXXXX")"
trap 'rm -f "$tmp_key" "$tmp_cert"' EXIT

if ! output="$(openssl req -x509 -newkey rsa:4096 -nodes -sha256 -days "$VALID_DAYS" \
  -subj "$SUBJECT" -keyout "$tmp_key" -out "$tmp_cert" 2>&1)"; then
  printf '%s\n' "$output" >&2
  fail 'openssl could not create the key pair'
fi

keys_match "$tmp_cert" "$tmp_key" || fail 'The new certificate does not match the new private key'

chmod 600 "$tmp_key"
chmod 644 "$tmp_cert"
mv -f "$tmp_key" "$KEY_FILE"
mv -f "$tmp_cert" "$CERT_FILE"

if [[ "$replacing" == true ]]; then
  echo 'Replaced the registry token keys, restart the registry and the api so they load the new pair'
else
  echo 'Created the registry token keys'
fi
print_summary
