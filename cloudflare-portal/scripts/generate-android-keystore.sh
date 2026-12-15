#!/usr/bin/env bash
set -euo pipefail

KEYSTORE_FILE="${1:-adama-portal-release.keystore}"
ALIAS="${2:-adama-portal}"

if [[ -f "$KEYSTORE_FILE" ]]; then
  echo "Refusing to overwrite existing keystore: $KEYSTORE_FILE" >&2
  exit 1
fi

echo "Generating permanent Android release keystore: $KEYSTORE_FILE (alias: $ALIAS)"
keytool -genkeypair -v \
  -keystore "$KEYSTORE_FILE" \
  -alias "$ALIAS" \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000

echo ""
echo "=== Add these 4 Secrets under GitHub -> Settings -> Secrets -> Actions ==="
echo "1) ANDROID_KEY_ALIAS    = $ALIAS"
echo "2) ANDROID_KEYSTORE_PASSWORD = <keystore password you entered>"
echo "3) ANDROID_KEY_PASSWORD      = <key password you entered>"
echo "4) ANDROID_KEYSTORE_BASE64   = (copy line below)"
echo ""
base64 < "$KEYSTORE_FILE" | tr -d '\n'
echo ""
