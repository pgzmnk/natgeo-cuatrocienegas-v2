#!/bin/bash
set -euo pipefail

# Only run in remote (Claude Code on the web) environments
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

# Load .env into the session environment
if [ -f "$CLAUDE_PROJECT_DIR/.env" ]; then
  echo "Loading .env..."
  while IFS= read -r line || [ -n "$line" ]; do
    # Skip comments and empty lines
    [[ "$line" =~ ^#.*$ || -z "$line" ]] && continue
    echo "export $line" >> "$CLAUDE_ENV_FILE"
  done < "$CLAUDE_PROJECT_DIR/.env"
fi

# Install gh CLI if not present
if ! command -v gh &> /dev/null; then
  echo "Installing gh CLI..."
  curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    | dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg 2>/dev/null
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    | tee /etc/apt/sources.list.d/github-cli.list > /dev/null
  apt-get update -qq && apt-get install -y -qq gh
  echo "gh CLI installed: $(gh --version | head -1)"
else
  echo "gh CLI already available: $(gh --version | head -1)"
fi

# Install npm dependencies
if [ -f "$CLAUDE_PROJECT_DIR/package.json" ]; then
  echo "Installing npm dependencies..."
  cd "$CLAUDE_PROJECT_DIR"
  npm install
fi
