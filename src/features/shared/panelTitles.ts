import type { PanelId } from '../../app/store';

/** Each result panel's name: its header, and its switch in the settings. */
export const PANEL_TITLES: Record<PanelId, string> = {
  verdict: 'Viewing verdict',
  moon: 'Moon',
  location: 'Location',
  time: 'Time',
};
