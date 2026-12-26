/** The two pills and the panels they open: their names, labels, and the ids that link them. */
export type PanelName = 'place' | 'time';

export const PANEL_LABEL: Record<PanelName, string> = { place: 'Place', time: 'Time' };

export const pillId = (panel: PanelName): string => `${panel}-pill`;
export const panelId = (panel: PanelName): string => `${panel}-panel`;

/**
 * Focuses the first field of a pill's panel: the place search, or the time slider. The panel may
 * still be sliding in: the browser must not scroll to where it starts.
 */
export function focusFirstField(panel: PanelName): void {
  document
    .getElementById(panelId(panel))
    ?.querySelector<HTMLElement>('input, select, textarea')
    ?.focus({ preventScroll: true });
}

/** The Settings menu and the gear that opens it. */
export const SETTINGS_MENU_ID = 'settings-menu';
export const SETTINGS_BUTTON_ID = 'settings-button';
/** On a phone: the Moon card and the button that brings it. */
export const MOON_CARD_ID = 'moon-card';
export const MORE_INFO_ID = 'more-info';
