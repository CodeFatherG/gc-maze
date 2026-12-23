// Print Kit: the licence every file the Maker downloads carries, and who to credit. The same for every maze. The
// download, the page, the print notes and the solution sheet all take it from here, so they always agree.

export const LICENCE = Object.freeze({
  credit: 'Gift Card Slide & Seek by PapaG (CodeFatherG)',
  shortName: 'CC BY-NC-SA 4.0',
  url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
});

/** The name people and tools look for, so it keeps the usual spelling. */
export const LICENCE_FILE = 'LICENSE.txt';

/** The licence on one line, for a file that may be passed on without the others. The address is short enough to type. */
export const licenceLine = (): string =>
  `${LICENCE.credit}. Licence: ${LICENCE.shortName}, ${LICENCE.url.replace(/^https:\/\/|\/$/g, '')}`;

/** The licence file's text: a summary, with the address of the licence itself. CRLF and short lines, as the print notes. */
export function licenceText(): string {
  const { credit, shortName, url } = LICENCE;
  const lines = [
    'GIFT CARD SLIDE & SEEK: LICENCE',
    '',
    credit,
    'Licensed under Creative Commons Attribution-NonCommercial-ShareAlike 4.0',
    `International (${shortName}).`,
    '',
    'YOU MAY',
    '- Print, copy and share these files.',
    '- Change them and share what you make.',
    '',
    'AS LONG AS YOU',
    '- Give credit, link to the licence and say if you changed anything.',
    "- Don't use them commercially, such as by selling the files or prints of them.",
    '- Share anything you make from them under this same licence.',
    '',
    'CREDIT TO COPY',
    `${credit}, licensed under ${shortName}`,
    url,
    '',
    'WHAT IT COVERS',
    'Every file in this download, and the same files downloaded on their own. It',
    "doesn't cover the website's source code.",
    '',
    'This is a summary. The licence itself is what counts:',
    `${url}legalcode`,
  ];
  return lines.map((line) => `${line}\r\n`).join('');
}
