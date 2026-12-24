/** The two pills and the panels they open: their names, labels, and the ids that link them. */
export type PanelName = 'place' | 'time';

export const PANEL_LABEL: Record<PanelName, string> = { place: 'Place', time: 'Time' };

export const pillId = (panel: PanelName): string => `${panel}-pill`;
export const panelId = (panel: PanelName): string => `${panel}-panel`;

/** Focuses the first field of a pill's panel: the place search, or the time slider. */
export function focusFirstField(panel: PanelName): void {
  document
    .getElementById(panelId(panel))
    ?.querySelector<HTMLElement>('input, select, textarea')
    ?.focus();
}
