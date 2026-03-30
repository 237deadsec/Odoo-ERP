#!/bin/bash
#
# firejail-claude.sh - Run Claude Code inside a firejail sandbox.
#
# Drop-in replacement for the `claude` CLI. Provides filesystem isolation by
# running Claude inside a firejail sandbox. Only explicitly allowed home
# directories are visible to Claude inside the sandbox.
#
# The Odoo workspace is pre-whitelisted so Claude can read and edit source
# files. Additional directories can be added with --add-dir.
#
# LIMITATIONS
#   Firejail always creates a PID namespace. This prevents:
#   - VSCode IDE integration (`claude /ide`)
#   - Running Odoo (psutil fails reading /proc/1/stat on shutdown)
#   - Running headless Chrome (process detection issues)
#   Use bwrap-claude.sh if you need these features.
#
# REQUIREMENTS
#   - firejail installed and available on PATH
#   - Claude Code binary at ~/.local/bin/claude
#
# USAGE
#   firejail-claude.sh [--add-dir <path> ...] [--openrouter] [claude args...]
#
# OPTIONS
#   --add-dir <path>
#       Whitelist <path> read-write inside the sandbox in addition to the
#       pre-configured Odoo directories. Also passed to Claude as --add-dir
#       so its internal tool access matches the sandbox. All other arguments
#       are forwarded to Claude.
#
#   --openrouter
#       Configure Claude to use OpenRouter as a proxy for Anthropic API calls.
#       Requires OPENROUTER_API_KEY to be set in the host environment.
#       The following environment variables are passed to the sandbox:
#         - ANTHROPIC_BASE_URL (default: https://openrouter.ai/api)
#         - ANTHROPIC_AUTH_TOKEN (set to OPENROUTER_API_KEY)
#         - ANTHROPIC_API_KEY (empty, required for OpenRouter)
#         - ANTHROPIC_DEFAULT_HAIKU_MODEL (default: z-ai/glm-4.7-flash)
#         - ANTHROPIC_DEFAULT_SONNET_MODEL (default: z-ai/glm-5-turbo)
#         - ANTHROPIC_DEFAULT_OPUS_MODEL (default: z-ai/glm-5)
#       All defaults can be overridden by setting the corresponding host
#       environment variables.
#
# ENVIRONMENT
#   ODOO_BASE          Path to the Odoo workspace (default: ~/src/odoo)
#   FIREJAIL_PROFILE   Path to the firejail profile
#                      (default: ~/.config/firejail/claude.profile)
#
# SANDBOX LAYOUT (see claude.profile for full details)
#   Writable paths:
#     ~/.cache/claude*          Claude cache directories
#     ~/.claude, ~/.claude.json Claude config and session data
#     ~/.local/bin/claude       Claude binary symlink (allows auto-updates)
#     ~/.local/share/claude     Claude binary versions cache
#     ~/.local/state/claude     Claude state
#     $ODOO_BASE                Odoo workspace (community + enterprise)
#     <--add-dir paths>         Extra project directories passed by the caller
#
#   System (via private-etc):
#     /etc                      Minimal /etc with only necessary files
#                               (alternatives, ca-certificates, hosts,
#                                passwd, resolv.conf, ssl, ...)
#
#   Ephemeral:
#     /dev                      Minimal device nodes (via private-dev)
#     /tmp                      Temporary files (via private-tmp)
#
# WORKING DIRECTORY
#   The sandbox starts in $ODOO_BASE.

set -e
HOME="${HOME:-/home/$(whoami)}"
CLAUDE_BIN="${CLAUDE_BIN:-$HOME/.local/bin/claude}"

if [[ ! -x "$CLAUDE_BIN" ]]; then
  echo "Claude Code not found at $CLAUDE_BIN" >&2
  exit 1
fi

CLAUDE_DIRS=(
  "$HOME/.cache/claude"
  "$HOME/.cache/claude-cli-nodejs"
  "$HOME/.claude"
  "$HOME/.local/state/claude"
)
CLAUDE_FILES=(
  "$HOME/.claude.json"
)
for d in "${CLAUDE_DIRS[@]}"; do
  mkdir -p "$d"
done
for f in "${CLAUDE_FILES[@]}"; do
  [[ -e "$f" ]] || touch "$f"
done

ODOO_BASE="${ODOO_BASE:-$HOME/src/odoo}"

PROFILE="${FIREJAIL_PROFILE:-$HOME/.config/firejail/claude.profile}"
if [[ ! -f "$PROFILE" ]]; then
  echo "Firejail profile not found at $PROFILE" >&2
  exit 1
fi

ALLOW_DIRS=("$ODOO_BASE")
CLAUDE_ARGS=()
USE_OPENROUTER=false
while [[ $# -gt 0 ]]; do
  if [[ "$1" == "--add-dir" ]]; then
    shift
    ALLOW_DIRS+=("$(cd "$1" && pwd)")
    shift
  elif [[ "$1" == "--openrouter" ]]; then
    USE_OPENROUTER=true
    shift
  else
    CLAUDE_ARGS+=("$1")
    shift
  fi
done

FIREJAIL_ARGS=(
  --profile="$PROFILE"
)

for path in "${ALLOW_DIRS[@]}"; do
  FIREJAIL_ARGS+=("--whitelist=$path")
done

if [[ "$USE_OPENROUTER" == true ]]; then
  if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
    echo "Error: --openrouter requires OPENROUTER_API_KEY to be set" >&2
    exit 1
  fi
  FIREJAIL_ARGS+=(
    "--env=OPENROUTER_API_KEY=$OPENROUTER_API_KEY"
    "--env=ANTHROPIC_BASE_URL=${ANTHROPIC_BASE_URL:-https://openrouter.ai/api}"
    "--env=ANTHROPIC_AUTH_TOKEN=$OPENROUTER_API_KEY"
    "--env=ANTHROPIC_API_KEY="
    "--env=ANTHROPIC_DEFAULT_HAIKU_MODEL=${ANTHROPIC_DEFAULT_HAIKU_MODEL:-z-ai/glm-4.7-flash}"
    "--env=ANTHROPIC_DEFAULT_SONNET_MODEL=${ANTHROPIC_DEFAULT_SONNET_MODEL:-z-ai/glm-5-turbo}"
    "--env=ANTHROPIC_DEFAULT_OPUS_MODEL=${ANTHROPIC_DEFAULT_OPUS_MODEL:-z-ai/glm-5}"
  )
fi

CLAUDE_CMD=()
for d in "${ALLOW_DIRS[@]}"; do
  CLAUDE_CMD+=(--add-dir "$d")
done
CLAUDE_CMD+=("${CLAUDE_ARGS[@]}")

cd "$ODOO_BASE"
echo "Running: firejail ${FIREJAIL_ARGS[*]} -- $CLAUDE_BIN ${CLAUDE_CMD[*]}" >&2
exec firejail "${FIREJAIL_ARGS[@]}" -- "$CLAUDE_BIN" "${CLAUDE_CMD[@]}"
