// Drawer Production: how the seed label reads in each style: binary dots (most significant bit first, in groups of
// four), hex or decimal digits. As the reference generator's label_text().

export const LABEL_STYLES = ['binary', 'hex', 'decimal'] as const;
/** How the seed is engraved. */
export type LabelStyle = (typeof LABEL_STYLES)[number];
export const DEFAULT_LABEL_STYLE: LabelStyle = 'binary';
/** What the Maker calls each style. */
export const LABEL_STYLE_NAMES: Record<LabelStyle, string> = { binary: 'Binary dots', hex: 'Hex', decimal: 'Decimal' };

/** Only binary dots need a key to read them (the solution sheet gives one). */
export const labelHasDots = (style: LabelStyle): boolean => style === 'binary';

/** 11893 → '0010 1110 0111 0101' in binary, '2E75h' in hex, '11893' in decimal. */
export function labelText(seed: number, style: LabelStyle = DEFAULT_LABEL_STYLE): string {
  switch (style) {
    case 'binary':
      // Always 16 digits, so always four groups of four.
      return seed.toString(2).padStart(16, '0').match(/.{4}/g)!.join(' ');
    case 'hex': {
      const digits = seed.toString(16).toUpperCase().padStart(4, '0');
      // On seven bars, capital B and D would look like 8 and 0.
      return `${digits.replaceAll('B', 'b').replaceAll('D', 'd')}h`;
    }
    case 'decimal':
      return String(seed);
  }
}
