# Gift Card Slide & Seek

A free website for making a 3D-printed gift box. The gift card sits in a drawer that comes out only once the
recipient has solved a hidden maze by feel.

**Live site:** https://gc-maze.papag.workers.dev/

The person giving the gift picks a level or types a seed, a number from 0 to 65535 in binary, hex or
decimal. The site turns it into a maze and gives them:

- a drawer to print, offered only after it has passed every fit test in a model of the box
- a solution sheet, for loading and testing the box
- the box parts, a choice of three bases and ten bows, and the print notes
- if they pick their printer, a print project that opens in Bambu Studio or OrcaSlicer with the plates and settings ready

A new maze in the same box needs only a new drawer. The same seed always makes the same maze. Everything runs in the
visitor's browser, and the site contacts no other site.

## Run it

You need the Node version in `.node-version` (22.19 or later).

```
npm install
npm run serve                      # builds, then serves http://127.0.0.1:4173/
npm run build -- --watch           # in a second terminal: rebuild on change
```

## Test

```
npx playwright install chromium    # once
npm test                           # everything a pull request must pass
```

[Working on the code](docs/development.md) covers running parts of the tests, the other browsers and reading a failure.

## Release

Merging to `main` doesn't change the live site. The owner releases from GitHub's Actions page:
[Releasing the site](docs/releasing.md) says how, and how to put the previous version back.

## Find your way around

| To find out | Read |
| --- | --- |
| How the code is laid out, tested and checked | [Working on the code](docs/development.md) |
| What a printed part has to meet | [CAD rules](docs/cad-rules.md) |
| How a seed becomes a maze | [How a seed becomes a maze](docs/maze-algorithm.md) |
| What the site must do | [Business rules](docs/domain/business-rules.md) |
| What a word means here | [Glossary](docs/domain/glossary.md) |
| How the parts of the product fit together | [Context map](docs/domain/context-map.md) |
| Why something is the way it is | [Decisions](docs/domain/decisions/README.md) |

## Licence

The files people download from the site are licensed CC BY-NC-SA 4.0, credited to PapaG (CodeFatherG). That licence
doesn't cover the site's source code.
