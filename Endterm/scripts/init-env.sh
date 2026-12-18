#!/bin/sh
# Create .env from .env.example with a random database password.
set -eu
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo ".env already exists, nothing changed"
  exit 0
fi

password=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')
umask 077 # only the current user can read the file
sed "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$password/" .env.example > .env
echo ".env created with a random database password"
