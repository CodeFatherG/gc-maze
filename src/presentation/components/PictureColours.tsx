// Colours the pictures of the bases, bows and tags as the page shows them, so they follow the Maker's colours without loading
// anything. In the files, each colour channel says how light one thing is (tools/render_base_pictures.py,
// render_bow_thumbnails.py and render_tag_pictures.py): red is the box, green the sample drawer, or the ribbon and bow, and blue
// whatever is white: the ground and the gift tag.
import { useId, type ReactNode } from 'react';
import type { PrintColour } from '../../domain/print-kit/index.ts';

/** A sample drawer in a contrasting colour, as the print notes advise. */
export const SAMPLE_DRAWER = '#F2C759';

/** `children` gets the CSS filter to put on each picture. */
export default function PictureColours({ red, green, children }: {
  red: PrintColour['code']; green: PrintColour['code']; children: (filter: string) => ReactNode;
}) {
  const id = useId();
  const [box, other] = [red, green].map((code) => [1, 3, 5].map((at) => parseInt(code.slice(at, at + 2), 16) / 255));
  const rows = [0, 1, 2].map((channel) => `${box[channel]} ${other[channel]} 1 0 0`);
  return (
    <>
      {/* Not display: none, which turns the filter off in Firefox. */}
      <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
        <filter id={id} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={[...rows, '0 0 0 1 0'].join(' ')} />
        </filter>
      </svg>
      {children(`url("#${id}")`)}
    </>
  );
}
