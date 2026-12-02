/** Theme tokens. `src/index.css` repeats these values as CSS variables; a test keeps them in sync. */
export const tokens = {
  base: '#0B0A12',
  surface: '#16141F',
  ink: '#ECE8F4',
  /** Secondary text. */
  muted: '#B9B3CC',
  /** Ectoplasm accent. */
  accent: '#7CFFB2',
  /** Warning pumpkin. */
  pumpkin: '#FF9F43',
  /** Borders of controls (needs 3:1 against its surroundings). */
  line: '#8F89A6',
} as const;

export type TokenName = keyof typeof tokens;

/** [foreground, background, minimum ratio, why]. Normal text 4.5, large text and UI 3. */
export const TOKEN_PAIRS: ReadonlyArray<readonly [TokenName, TokenName, number, string]> = [
  ['ink', 'base', 4.5, 'body text on background'],
  ['ink', 'surface', 4.5, 'body text on cards'],
  ['muted', 'base', 4.5, 'secondary text on background'],
  ['muted', 'surface', 4.5, 'secondary text on cards'],
  ['accent', 'base', 4.5, 'accent text and links on background'],
  ['accent', 'surface', 4.5, 'accent text on cards'],
  ['pumpkin', 'base', 4.5, 'warning text on background'],
  ['pumpkin', 'surface', 4.5, 'warning text on cards'],
  ['base', 'accent', 4.5, 'button text on accent'],
  ['base', 'pumpkin', 4.5, 'button text on pumpkin'],
  ['line', 'base', 3, 'control borders on background'],
  ['line', 'surface', 3, 'control borders on cards'],
  ['accent', 'surface', 3, 'focus ring and ghost outline'],
];
