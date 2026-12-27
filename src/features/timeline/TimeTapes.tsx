import { memo, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { useAppStore } from '../../app/store';
import { moonEventsBetween } from '../../core/astro/moonEvents';
import { moonIllumination } from '../../core/astro/phase';
import { hourMarks, onDay } from '../../core/time/days';
import { instantToWallTime, wallTimeToInstant, type WallTime } from '../../core/time/zone';
import type { Observer } from '../../core/types';
import { formatClock, formatDay, formatLocalDate, pad } from '../shared/format';
import { memoizeLast } from '../shared/memoizeLast';
import { useMoonSky } from '../shared/moonSky';
import { PhaseDisk } from '../shared/PhaseDisk';
import { useNow } from '../shared/useNow';
import { useTimeZone } from '../shared/useTimeZone';
import { bend, stretches, unbend, type Tape, type Turn } from './tape';
import {
  createTimeTapes,
  DAY_PX,
  FIRST_DAY,
  HOUR_MS,
  HOUR_PX,
  LAST_DAY,
  STEP_MINUTES,
} from './timeTapes';
import styles from './TimeTapes.module.css';
import { useElementWidth } from './useElementWidth';

/** The words under the mark push the rest aside: from how near, and how far, px. */
const DAY_BEND = [DAY_PX, 26] as const;
const HOUR_BEND = [33, 22] as const;
/** The Moon of the day under the mark is so much larger. */
const NEAR_SCALE = 1.35;
/** The hours fade before they touch the time in the middle, px from it. */
const HOUR_GONE = 45;
const HOUR_FADE = 9;
/** The Moon of a day is that of its evening. */
const EVENING = { hour: 21, minute: 0 };
/** "Now" is offered once the time is this far from it. */
const AWAY_MS = 2 * 60_000;
/** A wheel at rest this long lets the tape rest too, ms. */
const WHEEL_REST_MS = 140;
/** What a line of a wheel that counts in lines is worth, px. */
const WHEEL_LINE_PX = 33;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const px = (x: number) => `${x.toFixed(1)}px`;

interface BoxProps {
  tape: Tape;
  label: string;
  className: string | undefined;
  /** One unit, px, and how the middle is bent. */
  unit: number;
  room: readonly [reach: number, room: number];
  /** What the arrow keys and the page keys move it by. */
  steps: readonly [arrow: number, page: number];
  value: { now: number; min: number; max: number; text: string };
  /** The words under the mark, and the browser's own field to pick them by, unseen over them. */
  words: string;
  field: ReactNode;
  children: ReactNode;
}

/** A tape under a fixed mark, for a finger, a mouse, a wheel and the keyboard. */
function TapeBox(props: BoxProps) {
  const { tape, label, className, unit, room, steps, value, words, field, children } = props;
  const box = useRef<HTMLDivElement>(null);
  const pulled = useRef(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // By hand: React's own wheel listeners can't keep the browser from its own use of it.
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      const way = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      tape.push((way * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1)) / 1.5);
      clearTimeout(timer);
      timer = setTimeout(() => {
        tape.go(tape.at());
      }, WHEEL_REST_MS);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(timer);
      element.removeEventListener('wheel', onWheel);
    };
  }, [tape]);

  return (
    <div
      ref={box}
      className={className}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        pulled.current = false;
        tape.press(e.clientX);
      }}
      onPointerMove={(e) => {
        if (!e.isPrimary || !tape.move(e.clientX, e.timeStamp) || pulled.current) return;
        // Only now: a tap has to reach the field.
        pulled.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary || !tape.release(e.timeStamp)) return;
        if (e.target instanceof HTMLInputElement) return;
        const { left, width } = e.currentTarget.getBoundingClientRect();
        tape.go(tape.at() + unbend(e.clientX - left - width / 2, ...room) / unit);
      }}
      onPointerCancel={() => {
        tape.release(Infinity);
      }}
      onClickCapture={(e) => {
        if (!pulled.current) return;
        pulled.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div
        className={styles.tape}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={value.min}
        aria-valuemax={value.max}
        aria-valuenow={value.now}
        aria-valuetext={value.text}
        onKeyDown={(e) => {
          const [arrow, page] = steps;
          const by = {
            ArrowRight: arrow,
            ArrowUp: arrow,
            ArrowLeft: -arrow,
            ArrowDown: -arrow,
            PageUp: page,
            PageDown: -page,
          }[e.key];
          if (by === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
          e.preventDefault();
          tape.step(by);
        }}
      >
        {children}
      </div>
      <span className={styles.words} aria-hidden="true">
        {words}
      </span>
      {field}
    </div>
  );
}

/** One of the browser's own fields, over the words: a tap opens its picker, typing shows it. */
function Field({
  type,
  label,
  value,
  onChange,
}: {
  type: 'date' | 'time';
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const pointerType = useRef('');
  return (
    <input
      type={type}
      name={type}
      aria-label={label}
      className={styles.field}
      data-typing={typing}
      value={value}
      required
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      onPointerDown={(e) => {
        pointerType.current = e.pointerType;
      }}
      onMouseDown={(e) => {
        // A press may be the start of a pull: the field takes focus on the click.
        if (pointerType.current === 'mouse') e.preventDefault();
      }}
      onClick={(e) => {
        e.currentTarget.focus({ preventScroll: true });
        try {
          e.currentTarget.showPicker();
        } catch {
          // An older browser: the field has the focus, to type in.
          setTyping(true);
        }
      }}
      onKeyDown={(e) => {
        if (/^(\d|Arrow\w+|Backspace|Delete)$/.test(e.key)) setTyping(true);
      }}
      onBlur={() => setTyping(false)}
    />
  );
}

/** The Moon of one day, as it is that evening. */
const DayMoon = memo(function DayMoon({
  day,
  observer,
  timeZone,
}: {
  day: number;
  observer: Observer;
  timeZone: string;
}) {
  const { illuminatedFraction, waxing } = moonIllumination(observer, onDay(day, EVENING, timeZone));
  return (
    <PhaseDisk
      illuminatedFraction={illuminatedFraction}
      waxing={waxing}
      southernHemisphere={observer.latitude < 0}
      label=""
    />
  );
});

/** The day of the month, by the number of the day. */
const dateOf = (day: number) => new Date(day * 24 * HOUR_MS).getUTCDate();

function DayCells({ at, width }: { at: number; width: number }) {
  const observer = useAppStore((s) => s.observer);
  const timeZone = useTimeZone();
  const middle = Math.round(at);
  const reach = Math.ceil(width / 2 / DAY_PX);
  return Array.from({ length: 2 * reach + 1 }, (_, i) => {
    const day = middle + i - reach;
    const x = (day - at) * DAY_PX;
    const far = Math.min(1, Math.abs(x) / DAY_PX);
    return (
      <span
        key={day}
        className={styles.cell}
        style={{ transform: `translateX(${px(width / 2 + bend(x, ...DAY_BEND))})` }}
      >
        <span
          className={styles.moon}
          style={{ transform: `scale(${(NEAR_SCALE - (NEAR_SCALE - 1) * far).toFixed(3)})` }}
        >
          <DayMoon day={day} observer={observer} timeZone={timeZone} />
        </span>
        <span style={{ opacity: clamp((far - 0.55) / 0.45, 0, 1).toFixed(2) }}>{dateOf(day)}</span>
      </span>
    );
  });
}

/** The tape of hours is worked out in blocks this long, and this much further on both sides, hours. */
const BLOCK_HOURS = 12;
const BLOCK_MARGIN = 9;

const blockAround = (hours: number) => {
  const start = Math.floor(hours / BLOCK_HOURS) * BLOCK_HOURS;
  return [start - BLOCK_MARGIN, start + BLOCK_HOURS + BLOCK_MARGIN] as const;
};
const marksIn = memoizeLast((from: number, to: number, timeZone: string) =>
  hourMarks(new Date(from * HOUR_MS), new Date(to * HOUR_MS), timeZone),
);
const turnsIn = memoizeLast(
  (observer: Observer, from: number, to: number, refraction: boolean): Turn[] =>
    moonEventsBetween(observer, new Date(from * HOUR_MS), new Date(to * HOUR_MS), {
      refraction,
    }).events.flatMap(({ kind, time }) =>
      kind === 'transit' ? [] : [{ kind, ms: time.getTime() }],
    ),
);

/** Dots this far apart, for a Moon that is down. */
const DOT_PX = 7;

function HourCells({ at, width }: { at: number; width: number }) {
  const observer = useAppStore((s) => s.observer);
  const refraction = useAppStore((s) => s.refraction);
  const { timeZone, position } = useMoonSky();
  const [from, to] = blockAround(at);
  const middle = width / 2;
  const flat = (ms: number) => (ms / HOUR_MS - at) * HOUR_PX;
  const x = (ms: number) => middle + bend(flat(ms), ...HOUR_BEND);
  const inView = (ms: number) => Math.abs(flat(ms)) < middle + HOUR_PX;
  const turns = turnsIn(observer, from, to, refraction);
  const edge = (value: number) => clamp(value, -20, width + 20);
  return (
    <>
      {marksIn(from, to, timeZone).map(({ ms, hour }) =>
        inView(ms) ? (
          <span
            key={ms}
            className={styles.cell}
            style={{
              transform: `translateX(${px(x(ms))})`,
              opacity: clamp((Math.abs(x(ms) - middle) - HOUR_GONE) / HOUR_FADE, 0, 1).toFixed(2),
            }}
          >
            {pad(hour)}
          </span>
        ) : null,
      )}
      <svg className={styles.sky} aria-hidden="true">
        {stretches(turns, from * HOUR_MS, to * HOUR_MS, position.altitudeDeg > 0).map((part) => {
          const left = edge(x(part.from));
          const right = edge(x(part.to));
          if (right - left < 0.5) return null;
          // The dots move with the tape, whichever part of it is in view.
          const phase = (((left - flat(from * HOUR_MS)) % DOT_PX) + DOT_PX) % DOT_PX;
          return (
            <path
              key={part.from}
              className={part.up ? styles.up : styles.down}
              d={`M${left.toFixed(1)} 7H${right.toFixed(1)}`}
              strokeDashoffset={part.up ? undefined : phase.toFixed(1)}
            />
          );
        })}
        {turns.map(({ kind, ms }) =>
          inView(ms) ? (
            <circle
              key={ms}
              className={kind === 'rise' ? styles.rise : styles.set}
              cx={x(ms).toFixed(1)}
              cy={7}
              r={4.5}
            />
          ) : null,
        )}
        <rect className={styles.mark} x={middle - 2} y={-2} width={4} height={18} rx={2} />
      </svg>
    </>
  );
}

/** What was picked can't be had, or not just so; shown while the time it was about remains. */
interface Note {
  text: string;
  instant: Date;
}

/**
 * The date and the time as two endless tapes over the map: pull them, tap a day or an hour, or tap
 * the words in the middle for the browser's own picker. In the place's own time zone, never the
 * browser's. The days carry their Moon; the line under the hours is whole while the Moon is up and
 * dotted while it is down, with a dot in the map's colours where it rises and sets.
 */
export function TimeTapes() {
  const [tapes] = useState(createTimeTapes);
  useEffect(() => tapes.start(), [tapes]);
  const { day, hours } = useStore(tapes.at);
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [hourBox, hourWidth] = useElementWidth<HTMLDivElement>();
  const instant = useAppStore((s) => s.instant);
  const timeZone = useTimeZone();
  const now = useNow();
  const [note, setNote] = useState<Note | null>(null);

  const wall = instantToWallTime(instant, timeZone);
  const clock = formatClock(instant, timeZone);
  const away = Math.abs(instant.getTime() - now.getTime()) >= AWAY_MS;

  function pick(next: WallTime) {
    const { instant: resolved, resolution } = wallTimeToInstant(next, timeZone);
    useAppStore.getState().jumpTo(resolved);
    const asked = `${pad(next.hour)}:${pad(next.minute)}`;
    const text = {
      exact: '',
      'nonexistent-shifted-forward': `The clocks skip ${asked} that day`,
      'ambiguous-earlier-chosen': `${asked} comes twice that day, this is the first`,
    }[resolution];
    setNote({ text, instant: resolved });
  }

  function pickDate(value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (match) {
      pick({ ...wall, year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) });
    } else if (value) {
      // Browsers accept years up to 275760; an empty value is just a field being edited.
      setNote({ text: 'Pick a year up to 9999', instant });
    }
  }

  function pickTime(value: string) {
    const match = /^(\d{2}):(\d{2})/.exec(value);
    if (match) pick({ ...wall, hour: Number(match[1]), minute: Number(match[2]) });
  }

  return (
    <div role="group" className={styles.tapes} aria-label="Date and time" data-away={away}>
      <p className={styles.note} aria-live="polite">
        {note?.instant === instant ? note.text : ''}
      </p>
      <div ref={box} className={styles.days}>
        <TapeBox
          tape={tapes.days}
          label="Date"
          className={styles.box}
          unit={DAY_PX}
          room={DAY_BEND}
          steps={[1, 7]}
          value={{
            now: Math.round(day),
            min: FIRST_DAY,
            max: LAST_DAY,
            text: formatLocalDate(instant, timeZone),
          }}
          words={formatDay(instant, timeZone, now)}
          field={
            <Field
              type="date"
              label="Pick a date"
              value={`${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}`}
              onChange={pickDate}
            />
          }
        >
          {width > 0 ? <DayCells at={day} width={width} /> : null}
        </TapeBox>
      </div>
      <div ref={hourBox} className={styles.hours}>
        <TapeBox
          tape={tapes.hours}
          label="Time"
          className={styles.box}
          unit={HOUR_PX}
          room={HOUR_BEND}
          steps={[STEP_MINUTES / 60, 1]}
          value={{
            now: wall.hour * 60 + wall.minute,
            min: 0,
            max: 24 * 60 - 1,
            text: clock,
          }}
          words={clock}
          field={<Field type="time" label="Pick a time" value={clock} onChange={pickTime} />}
        >
          {hourWidth > 0 ? <HourCells at={hours} width={hourWidth} /> : null}
        </TapeBox>
        <button
          type="button"
          className={styles.now}
          hidden={!away}
          onClick={() => useAppStore.getState().setInstantToNow()}
        >
          Now
        </button>
      </div>
    </div>
  );
}
