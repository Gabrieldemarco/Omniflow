#!/bin/bash
set -e

echo "Building frontend..."
cd artifacts/omniflow
BASE_PATH=/ pnpm run build
cd ../..

echo "Copying static files..."
mkdir -p artifacts/api-server/dist
cp -r artifacts/omniflow/dist/public artifacts/api-server/dist/public

echo "Building API server..."
cd artifacts/api-server
pnpm run build
cd ../..

echo "Build complete."
