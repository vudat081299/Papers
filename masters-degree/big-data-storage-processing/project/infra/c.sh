#!/bin/bash
# c.sh <lệnh docker compose>: gọi compose đúng profile đang bật.
cd "$(dirname "$0")" || exit 1; P=$(cat .profile) || exit 1; exec docker compose --env-file .env --env-file "$P.env" --profile "$P" "$@"
