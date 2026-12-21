// Drawer Production: how the seed label reads (binary dots, most significant bit first, in nibbles).

/** 11893 → '0010 1110 0111 0101' */
export function labelText(seed) {
  const bits = seed.toString(2).padStart(16, '0');
  return bits.match(/.{4}/g).join(' ');
}
