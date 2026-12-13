'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { ageAtDate } from '@/lib/profile';

export interface TimelineScrubberProps {
  dates: string[];
  value: string;
  birthYear: number;
  onChange: (date: string) => void;
}

type DisplayMode = 'date' | 'age';

function formatShortDate(dateStr: string): string {
  if (dateStr === 'all') return 'Latest';
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

function formatFullDate(dateStr: string): string {
  if (dateStr === 'all') return 'Now (Latest)';
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function TimelineScrubber({
  dates,
  value,
  birthYear,
  onChange,
}: TimelineScrubberProps) {
  const [mode, setMode] = useState<DisplayMode>('date');

  const keyframes = useMemo(() => {
    const uniqueSorted = [...new Set(dates.filter((d) => d && d !== 'all'))].sort();
    return [...uniqueSorted, 'all'];
  }, [dates]);

  const rawIndex = keyframes.indexOf(value);
  const currentIndex = rawIndex >= 0 ? rawIndex : keyframes.length - 1;
  const currentKeyframe = keyframes[currentIndex] ?? 'all';
  const isLatest = currentKeyframe === 'all';
  const maxIndex = Math.max(0, keyframes.length - 1);

  const activeReadout = isLatest
    ? 'Now (Latest)'
    : mode === 'age'
      ? `Age ${ageAtDate({ birthYear }, currentKeyframe)} · ${formatShortDate(currentKeyframe)}`
      : `${formatFullDate(currentKeyframe)} · Age ${ageAtDate({ birthYear }, currentKeyframe)}`;

  const startBound =
    keyframes[0] && keyframes[0] !== 'all'
      ? mode === 'age'
        ? `Age ${ageAtDate({ birthYear }, keyframes[0])}`
        : formatShortDate(keyframes[0])
      : 'Start';

  return (
    <section className="timeline-scrubber" aria-label="Health time-travel timeline">
      <div className="scrubber-top">
        <div className="scrubber-status">
          <History size={13} aria-hidden="true" />
          <strong aria-live="polite">{activeReadout}</strong>
          {!isLatest && (
            <button
              type="button"
              className="scrubber-reset"
              onClick={() => onChange('all')}
              aria-label="Return to latest records"
            >
              Back to Latest
            </button>
          )}
        </div>

        <fieldset className="scrubber-mode" aria-label="Timeline scale">
          <button
            type="button"
            aria-pressed={mode === 'date'}
            onClick={() => setMode('date')}
          >
            Date
          </button>
          <button
            type="button"
            aria-pressed={mode === 'age'}
            onClick={() => setMode('age')}
          >
            Age
          </button>
        </fieldset>
      </div>

      <div className="scrubber-track-row">
        <button
          type="button"
          className="scrubber-step"
          disabled={currentIndex <= 0}
          aria-label="Previous snapshot"
          onClick={() => onChange(keyframes[Math.max(0, currentIndex - 1)] ?? 'all')}
        >
          <ChevronLeft size={14} />
        </button>

        <div className="scrubber-slider-wrap">
          <Slider
            min={0}
            max={maxIndex}
            step={1}
            disabled={maxIndex === 0}
            value={[currentIndex]}
            aria-label="Time travel across health snapshots"
            aria-valuetext={activeReadout}
            onValueChange={(next) => {
              const nextIdx = Array.isArray(next) ? next[0] : next;
              if (typeof nextIdx !== 'number') return;
              const clamped = Math.max(0, Math.min(maxIndex, Math.round(nextIdx)));
              onChange(keyframes[clamped] ?? 'all');
            }}
          />
          {maxIndex > 0 && (
            <div className="scrubber-ticks">
              {keyframes.map((kf, i) => (
                <button
                  key={kf}
                  type="button"
                  className={i === currentIndex ? 'active' : i < currentIndex ? 'past' : ''}
                  onClick={() => onChange(kf)}
                  title={kf === 'all' ? 'Now (Latest)' : formatFullDate(kf)}
                  aria-label={kf === 'all' ? 'Now (Latest)' : formatFullDate(kf)}
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className="scrubber-step"
          disabled={currentIndex >= maxIndex}
          aria-label="Next snapshot"
          onClick={() => onChange(keyframes[Math.min(maxIndex, currentIndex + 1)] ?? 'all')}
        >
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="scrubber-bounds">
        <span>{startBound}</span>
        <span title="Scrub or step through saved dates to inspect past organ snapshots">
          Time travel ({keyframes.length} snapshots)
        </span>
        <span>Latest</span>
      </div>
    </section>
  );
}

export default TimelineScrubber;
