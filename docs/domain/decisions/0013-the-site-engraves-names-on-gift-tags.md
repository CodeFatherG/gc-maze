# 0013. The site engraves names on gift tags
Date: 2026-12-30 · Status: accepted (adds BR-42, changes BR-20, BR-25 and BR-39)
## Context
Gift tags were blank, to write on with a pen. A Maker who wanted a printed name had to edit the part themselves. Every box part was a file the site serves, and only Drawer Production used the geometry kernel.
## Decision
The Print Kit engraves the name, as it owns the gift tags and a name never depends on the maze. It cuts the letters out of the served tag with the kernel, in a worker made for each name, so a name the Maker has typed past can simply be stopped.
The letters are the site's own copy of one font, as outlines, so the same name gives the same file on every device.
A name that would not print clearly is refused with the reason. It is never shrunk further, cut short or left off, and the files that hold the tag wait until it is changed.
The Print Kit has its own few lines to load the kernel, repeated from Drawer Production, because one context may not use another's infrastructure.
## Consequences
A new version of the kernel can change the bytes of an engraved tag, as it can a drawer's. The tests check that browsers and Node make the same file, not that it stays the same from one version to the next.
Some common names are too long: "Christopher" fits neither tag, and "Charlotte" only the one under the bow.
## Alternatives considered
A context of its own (more ceremony than one rule and one file need). Cutting the shape without the kernel (closed shapes are hard to get right by hand). Engraving in the maze worker (it is busy during runs). The browser's own fonts (they differ between devices). Raised letters (they would sit on the bed, under the face). Saving a blank tag when the name can't be engraved (the Maker might notice only after printing).
