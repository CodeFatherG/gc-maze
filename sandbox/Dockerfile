# Sandbox image for running Claude Code against this repo only.
#
# Toolchains:
#   - Python 3 venv with the CAD stack (trimesh, manifold3d, shapely, pillow, pytest)
#   - Node 22 LTS + TypeScript + Wrangler for the Cloudflare-deployed site/worker
#   - PrusaSlicer, for the virtual print check (tools/virtual_print.py)
#   - Claude Code CLI
#
# Built and launched by ../compose.yaml, which mounts the repo and selected
# parts of the host's ~/.claude.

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

# Slicer for tools/virtual_print.py, which checks how a part prints. It needs no display. About 390 MB with its libraries.
RUN apt-get update && apt-get install -y --no-install-recommends prusa-slicer \
    && rm -rf /var/lib/apt/lists/*

# GitHub CLI from GitHub's own apt repository: Debian's package is years behind.
RUN curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
         -o /usr/share/keyrings/githubcli-archive-keyring.gpg \
    && chmod 644 /usr/share/keyrings/githubcli-archive-keyring.gpg \
    && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
         > /etc/apt/sources.list.d/github-cli.list \
    && apt-get update && apt-get install -y --no-install-recommends gh \
    && rm -rf /var/lib/apt/lists/*

# System libraries the headless browsers need for the site's Playwright tests
# (the browsers themselves are downloaded per user into ~/.cache by
# `npx playwright install chromium firefox webkit`). Keep the version in step
# with @playwright/test in ../package.json.
RUN npx -y playwright@1.66.1 install-deps chromium firefox webkit \
    && rm -rf /var/lib/apt/lists/* /root/.npm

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
    && mkdir -p ${NPM_CONFIG_PREFIX} && chown node:node ${NPM_CONFIG_PREFIX} \
    && printf 'export VIRTUAL_ENV=%s NPM_CONFIG_PREFIX=%s\nexport PATH="%s/bin:%s/bin:$PATH"\n' \
         "${VIRTUAL_ENV}" "${NPM_CONFIG_PREFIX}" "${NPM_CONFIG_PREFIX}" "${VIRTUAL_ENV}" \
         > /etc/profile.d/sandbox-path.sh
# (Login shells reset PATH in /etc/profile; the profile.d script restores the
# venv and npm globals so Claude's shell finds python, tsc, wrangler, claude.)

# Git: the repo is mounted at its host path, which varies, and may be owned by
# a different uid on some hosts. SSH remotes are rewritten because no keys are mounted.
# commit.cleanup=scissors keeps '#<ticket> - ' commit subjects (commit skill) from
# being stripped as comments when a message is written in an editor.
COPY --chmod=755 git-credential-mcp-github gh sandbox-entrypoint /usr/local/bin/
RUN git config --system --add safe.directory '*' \
    && git config --system init.defaultBranch main \
    && git config --system commit.cleanup scissors \
    && git config --system url."https://github.com/".insteadOf git@github.com: \
    && git config --system --add url."https://github.com/".insteadOf ssh://git@github.com/ \
    && git config --system credential."https://github.com".helper mcp-github

USER node

# Directories that compose mounts over. Creating them here, owned by node,
# means fresh volumes are initialised with the right ownership.
RUN mkdir -p ${HOME}/.claude/projects ${HOME}/.claude/skills \
             ${HOME}/.claude/agents ${HOME}/.claude/plugins \
             ${HOME}/.cache ${HOME}/.npm ${HOME}/.config

# Global tools live in the image, not a volume, so a rebuild picks up new
# versions. Upgrade with: docker compose build --no-cache
RUN npm install -g \
        @anthropic-ai/claude-code \
        typescript \
        tsx \
        wrangler \
    && npm cache clean --force

# ~/.claude is a per-project volume with host skills, agents, plugins
# and this repo's transcripts/memory mounted on top (see compose.yaml). Setting
# CLAUDE_CONFIG_DIR keeps .claude.json inside it so it persists with the volume.
# Auto-update is off because the install is baked into the image.
ENV CLAUDE_CONFIG_DIR=${USER_HOME}/.claude \
    DISABLE_AUTOUPDATER=1 \
    WRANGLER_SEND_METRICS=false \
    SHELL=/bin/bash

ENTRYPOINT ["sandbox-entrypoint"]
CMD ["claude"]
