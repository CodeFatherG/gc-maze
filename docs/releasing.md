# Releasing the site

The site is at https://gc-maze.papag.workers.dev/, on Cloudflare's free hosting (`wrangler.jsonc`). Merging to `main`
doesn't change it. Two workflows on GitHub's Actions page do that, and only the repo's owner can start them.

## The usual release

1. **Staging** runs every check on the latest `main`, with the main journey in every browser. If they all pass, it moves
   the `staging` branch there. It also runs every night, and stops at once if `staging` is up to date. It never changes
   the live site.
2. **Release** puts `staging` live. It runs all the checks again, uploads the new version, checks it at an address of its
   own, moves the `production` branch forward, makes the version live and checks the live site.

If Staging fails, read why first. Then start it again, or use GitHub's "Re-run failed jobs".

If a check in Staging fails only sometimes, you can get past it by choosing `main` when you start Release. Releasing from
`staging` is then refused until Staging catches up, because `production` never moves back.

Never push to `staging` or `production` by hand. It releases nothing, and a commit that `main` lacks blocks the next run.

## When a release fails

The run names the step that failed:

| Failed step | The live site | What to do |
| --- | --- | --- |
| Any step before "Make the new version live" | Hasn't changed | Fix the problem, or start Release again |
| "Make the new version live" | The run puts the previous version back | Start Release again |
| "Check the live site" | Has the new version. Nothing is undone, as the cause may only be a slow rollout | Open the site. If it is broken, put the previous version back |

## Put the previous version back

In the Cloudflare dashboard, open **Workers & Pages > gc-maze > Deployments**, choose the three dots beside the version
you want, then **Rollback**.

## Setup

- **Version URLs:** in the Cloudflare dashboard, open **Workers & Pages > gc-maze > Settings > Domains & Routes** and turn
  on **Version URLs**. Release needs them to check a version before it goes live.
- **Secrets:** Release uses two GitHub Actions secrets, `CLOUDFLARE_API_TOKEN` (limited to the `gc-maze` Worker) and
  `CLOUDFLARE_ACCOUNT_ID`. When the token expires, releases fail at the upload and the live site stays up. Make a new
  token and replace the secret.
- **Cloudflare's own builds:** don't connect this repo to them. They would skip all of these checks.
