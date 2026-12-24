import { useEffect, useState } from 'react';
import controls from '../features/shared/controls.module.css';
import { IconShare } from '../features/shared/icons';
import styles from './ShareButton.module.css';
import { useAppStore } from './store';
import { serializeUrlState } from './urlState';
import { useHasTouch } from './useIsTabletUp';

const MESSAGE_MS = 2_500;

/** The link to what is on screen. Always with its place, also when it is only the app's first one. */
function shareUrl(): string {
  const { origin, pathname } = window.location;
  const search = serializeUrlState({ ...useAppStore.getState(), placeChosen: true });
  return `${origin}${pathname}${search}`;
}

/** Hands the link to the phone's own share sheet; copies it where there is none. */
export function ShareButton() {
  const touch = useHasTouch();
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), MESSAGE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [message]);

  const share = async () => {
    const url = shareUrl();
    if (touch && 'share' in navigator) {
      try {
        await navigator.share({ title: 'Moon Map', url });
        return;
      } catch (error) {
        // Closed without sharing.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copied');
    } catch {
      setMessage('Couldn’t copy the link');
    }
  };

  return (
    <span className={styles.share}>
      <span role="status" className={styles.message}>
        {message}
      </span>
      <button type="button" className={controls.button} onClick={() => void share()}>
        <IconShare />
        Share
      </button>
    </span>
  );
}
