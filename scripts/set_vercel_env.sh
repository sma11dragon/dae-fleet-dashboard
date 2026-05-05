#!/bin/bash
cd "/Users/siewloongchan/Documents/DAE - Operations/Products/Dashboard/fleet-dashboard"

add_env() {
  echo "Adding $1..."
  printf '%s' "$2" | vercel env add "$1" production --force
}

add_env DATABASE_URL "postgresql://neondb_owner:npg_9MCdI3qgHJWo@ep-tiny-flower-aozfuhc3.c-2.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
add_env NEXTAUTH_SECRET "PPjIQDJc9feb1KFr9HmBuPIOZ0uR1HkLhGZaU6Fh8/I="
add_env NEXTAUTH_URL "https://fleet.daeit.com.sg"
add_env OPENROUTER_API_KEY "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"
add_env AI_PROVIDER "deepseek"
add_env AI_ENCRYPTION_KEY "23242d3f13fe13d55d8b73ce258a828aa4163aa979e794f83fb15865119c779f"

echo "All env vars set."
