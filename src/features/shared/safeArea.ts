export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** What the phone's notch and bottom bar cover of each edge, px (--safe-*, global.css). */
export function safeInsets(): Insets {
  const root = getComputedStyle(document.documentElement);
  const inset = (edge: keyof Insets) =>
    Number.parseFloat(root.getPropertyValue(`--safe-${edge}`)) || 0;
  return { top: inset('top'), right: inset('right'), bottom: inset('bottom'), left: inset('left') };
}
