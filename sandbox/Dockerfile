# Sandbox image for running Claude Code against this repo only.
#
# Toolchains:
#   - Python 3 venv with the CAD stack (trimesh, manifold3d, shapely, pillow, pytest)
#   - Node 22 LTS + TypeScript + Wrangler for the Cloudflare-deployed site/worker
#   - Claude Code CLI
#
# Built and launched by ../compose.yaml, which mounts only the repo and the
# host's ~/.claude.

FROM node:22-bookworm

ARG USER_UID=1000
ARG USER_GID=1000
# Home directory path to give the container user. compose passes your host $HOME
# so ~/.claude (mounted from the host) sits at the same absolute path: plugin
# manifests store absolute paths and hooks use $HOME/.claude/...
ARG USER_HOME=/home/node
ARG TZ=Etc/UTC

ENV TZ=${TZ} \
    DEBIAN_FRONTEND=noninteractive

# System packages: python, build tools for any wheel without a prebuilt binary,
# DejaVu fonts (the render scripts and solution sheets load them by path),
# and the usual CLI tools Claude reaches for.
RUN apt-get update && apt-get install -y --no-install-recommends \
        python3 python3-venv python3-dev \
        build-essential \
        git less jq ripgrep fd-find tree unzip zip procps \
        ca-certificates curl \
        fonts-dejavu-core \
        libspatialindex-dev \
    && ln -s /usr/bin/fdfind /usr/local/bin/fd \
    && rm -rf /var/lib/apt/lists/*

# Match the container user to the host user (uid, gid and home path) so files
# written to the repo and ~/.claude keep the right owner and paths resolve.
RUN groupmod -o -g ${USER_GID} node \
    && usermod -o -u ${USER_UID} -g ${USER_GID} node \
    && if [ "${USER_HOME}" != /home/node ]; then \
         mkdir -p "$(dirname "${USER_HOME}")" && usermod -d "${USER_HOME}" -m node; \
       fi
ENV HOME=${USER_HOME}

# Python: one venv on PATH, owned by the user so Claude can `pip install` more.
ENV VIRTUAL_ENV=/opt/venv \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONDONTWRITEBYTECODE=1
ENV PATH=${VIRTUAL_ENV}/bin:${PATH}
COPY requirements.txt /tmp/requirements.txt
RUN python3 -m venv ${VIRTUAL_ENV} \
    && pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r /tmp/requirements.txt \
    && rm /tmp/requirements.txt \
    && chown -R node:node ${VIRTUAL_ENV}

# Node: global installs go to a user-owned prefix (so Claude Code can self-update
# and `npm i -g` works without root). pnpm/yarn available through corepack.
ENV NPM_CONFIG_PREFIX=/opt/npm-global
ENV PATH=${NPM_CONFIG_PREFIX}/bin:${PATH}
RUN corepack enable \
    && mkdir -p ${NPM_CONFIG_PREFIX} && chown node:node ${NPM_CONFIG_PREFIX}

# Git: the repo is mounted at its host path, which varies, and may be owned by
# a different uid on some hosts.
RUN git config --system --add safe.directory '*' \
    && git config --system init.defaultBranch main

USER node

# Directories that compose mounts over. Creating them here, owned by node,
# means fresh volumes are initialised with the right ownership.
RUN mkdir -p ${HOME}/.claude ${HOME}/.cache ${HOME}/.npm ${HOME}/.config

# Global tools live in the image, not a volume, so a rebuild picks up new
# versions. Upgrade with: docker compose build --no-cache
RUN npm install -g \
        @anthropic-ai/claude-code \
        typescript \
        tsx \
        wrangler \
    && npm cache clean --force

# ~/.claude is your host directory (skills, agents, plugins, settings, login).
# Pointing CLAUDE_CONFIG_DIR at it also keeps the container's own .claude.json
# there (as ~/.claude/.claude.json), so it persists without touching the
# host's ~/.claude.json. Auto-update is off because the install is baked in.
ENV CLAUDE_CONFIG_DIR=${USER_HOME}/.claude \
    DISABLE_AUTOUPDATER=1 \
    WRANGLER_SEND_METRICS=false \
    SHELL=/bin/bash


CMD ["claude"]
