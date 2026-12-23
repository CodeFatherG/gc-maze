#!/usr/bin/env bash
# Moves a branch on GitHub forward to a commit, creating the branch if it doesn't exist.
# The branch never moves any other way: if it holds commits the new one lacks, this fails and changes nothing.
#
#   TOKEN=<github token> fast-forward.sh <branch> <commit> [--check]
#
# --check only says whether the branch can move.
set -euo pipefail
branch=$1 commit=$2 mode=${3:-}

auth="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$TOKEN" | base64 -w0)"
remote() { git -c http.extraheader="$auth" "$@"; }

tip=$(remote ls-remote origin "refs/heads/$branch" | cut -f1)
if [ "$tip" = "$commit" ]; then
  echo "$branch is already at $commit"
  exit 0
fi
if [ -n "$tip" ]; then
  if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
    remote fetch --quiet --unshallow origin "$commit"
  fi
  remote fetch --quiet origin "refs/heads/$branch"
  if git merge-base --is-ancestor "$commit" "$tip"; then
    echo "::error::$branch is already ahead, at $tip. It never moves back to $commit."
    exit 1
  fi
  if ! git merge-base --is-ancestor "$tip" "$commit"; then
    echo "::error::$branch has commits that $commit lacks, so it can't be fast-forwarded."
    exit 1
  fi
fi
if [ "$mode" = --check ]; then
  echo "$branch can move from ${tip:-nothing} to $commit"
  exit 0
fi
remote push origin "$commit:refs/heads/$branch"
