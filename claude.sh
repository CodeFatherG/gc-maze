#!/usr/bin/env bash
# Launch Claude Code in the sandbox container (see compose.yaml).
#
#   ./claude.sh [claude args...]     start Claude in the repo, passing args through
#   ./claude.sh --yolo [args...]     same, with --dangerously-skip-permissions
#   ./claude.sh --shell              open a bash shell in the sandbox instead
#   ./claude.sh --ports ...          also publish dev ports (8787 wrangler, 5173 vite)
#   ./claude.sh --rebuild ...        rebuild the image without cache first
#
# The image is always built (from cache) on launch, so Dockerfile changes apply.
#
# Launcher flags must come before any Claude args.
set -euo pipefail

cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")"
export PWD   # compose mounts the repo at this same path

# Claude's key for this repo's transcripts and memory under ~/.claude/projects
# (the repo path with every non-alphanumeric character replaced by "-").
export CLAUDE_PROJECT_KEY="${PWD//[^A-Za-z0-9]/-}"

# Docker would create missing bind sources as root (and a missing file as a
# directory): make sure they exist and are ours.
mkdir -p "$HOME/.claude/skills" "$HOME/.claude/agents" "$HOME/.claude/plugins" \
         "$HOME/.claude/projects/$CLAUDE_PROJECT_KEY"
[[ -e "$HOME/.claude/settings.json" ]] || echo '{}' > "$HOME/.claude/settings.json"

# Host MCP servers (user-level, plus any set for this repo) are copied to a private
# file per launch, so the host stays the source of truth and tokens stay out of argv.
export SANDBOX_MCP_CONFIG="$HOME/.cache/claude-sandbox/mcp-$CLAUDE_PROJECT_KEY.json"
mkdir -p "$(dirname "$SANDBOX_MCP_CONFIG")"
(umask 077 && python3 -I - "$HOME/.claude.json" "$PWD" > "$SANDBOX_MCP_CONFIG") <<'PY'
import json, sys
try:
    cfg = json.load(open(sys.argv[1]))
except (OSError, ValueError):
    cfg = {}
servers = dict(cfg.get("mcpServers") or {})
servers.update((cfg.get("projects", {}).get(sys.argv[2], {}) or {}).get("mcpServers") or {})
# Agents here need CI results, which the remote GitHub server only offers in its
# non-default "actions" toolset. An explicit host setting wins.
github = servers.get("github") or {}
if str(github.get("url", "")).startswith("https://api.githubcopilot.com/mcp"):
    github.setdefault("headers", {}).setdefault("X-MCP-Toolsets", "default,actions")
json.dump({"mcpServers": servers}, sys.stdout)
PY

# Run as the host user so files written into the repo keep your ownership.
export SANDBOX_UID="$(id -u)" SANDBOX_GID="$(id -g)"

# Hand git identity to the container unless already set in the environment.
: "${GIT_AUTHOR_NAME:=$(git config user.name 2>/dev/null || true)}"
: "${GIT_AUTHOR_EMAIL:=$(git config user.email 2>/dev/null || true)}"
: "${GIT_COMMITTER_NAME:=$GIT_AUTHOR_NAME}"
: "${GIT_COMMITTER_EMAIL:=$GIT_AUTHOR_EMAIL}"
for v in GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL; do
  if [[ -n "${!v}" ]]; then export "$v"; else unset "$v"; fi
done

run_opts=(--rm --build)
cmd=(claude)
build=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --shell)   cmd=(bash); shift ;;
    --yolo)    cmd=(claude --dangerously-skip-permissions); shift ;;
    --ports)   run_opts+=(--service-ports); shift ;;
    --rebuild) build=(docker compose build --no-cache); shift ;;
    -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *)         break ;;
  esac
done

if ! docker info >/dev/null 2>&1; then
  echo "error: can't reach the Docker daemon." >&2
  echo "Start Docker Desktop and enable WSL integration for this distro" >&2
  echo "(Settings > Resources > WSL integration)." >&2
  exit 1
fi

(( ${#build[@]} )) && "${build[@]}"

# --mcp-config takes several values, so it goes last to avoid swallowing a prompt.
[[ "${cmd[0]}" == claude ]] && cmd+=("$@" --mcp-config /etc/claude-sandbox/mcp.json)

exec docker compose run "${run_opts[@]}" claude "${cmd[@]}"
