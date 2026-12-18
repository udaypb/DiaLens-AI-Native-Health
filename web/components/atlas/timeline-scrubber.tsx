'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { ageAtDate } from '@/lib/profile';

export interface DateActivity {
  reports: number;
  inputs: number;
  labels?: string[];
}

export interface TimelineScrubberProps {
  dates: string[];
  value: string;
  birthYear: number;
  activityByDate?: Record<string, DateActivity>;
  onChange: (date: string) => void;
}

type DisplayMode = 'date' | 'age';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

function parseYearMonth(dateStr: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})/.exec(dateStr);
  if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };
  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function TimelineScrubber({
  dates,
  value,
  birthYear,
  activityByDate,
  onChange,
}: TimelineScrubberProps) {
  const [mode, setMode] = useState<DisplayMode>('date');
  const [calendarOpen, setCalendarOpen] = useState(false);

  const keyframes = useMemo(() => {
    const uniqueSorted = [...new Set(dates.filter((d) => d && d !== 'all'))].sort();
    return [...uniqueSorted, 'all'];
  }, [dates]);

  const isLatest = !value || value === 'all';
  const maxIndex = Math.max(0, keyframes.length - 1);

  const currentIndex = useMemo(() => {
    if (isLatest) return maxIndex;
    const exact = keyframes.indexOf(value);
    if (exact >= 0) return exact;
    // If user picked an arbitrary calendar date between snapshots, place thumb at latest keyframe <= value
    let idx = 0;
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (keyframes[i] <= value) idx = i;
      else break;
    }
    return idx;
  }, [isLatest, keyframes, maxIndex, value]);

  const latestRecordedDate = keyframes.length > 1 ? keyframes[keyframes.length - 2] : '';
  const initialYm = parseYearMonth(!isLatest ? value : latestRecordedDate);
  const [viewYm, setViewYm] = useState<{ year: number; month: number }>(initialYm);

  // Sync displayed calendar month when value changes externally (e.g. clicking slider ticks)
  useEffect(() => {
    if (!isLatest) {
      setViewYm(parseYearMonth(value));
    } else if (latestRecordedDate) {
      setViewYm(parseYearMonth(latestRecordedDate));
    }
  }, [isLatest, value, latestRecordedDate]);

  const activeReadout = isLatest
    ? 'Now (Latest)'
    : mode === 'age'
      ? `Age ${ageAtDate({ birthYear }, value)} · ${formatShortDate(value)}`
      : `${formatFullDate(value)} · Age ${ageAtDate({ birthYear }, value)}`;

  const startBound =
    keyframes[0] && keyframes[0] !== 'all'
      ? mode === 'age'
        ? `Age ${ageAtDate({ birthYear }, keyframes[0])}`
        : formatShortDate(keyframes[0])
      : 'Start';

  const effectiveActivity = useMemo<Record<string, DateActivity>>(() => {
    if (activityByDate) return activityByDate;
    const map: Record<string, DateActivity> = {};
    for (const d of dates) {
      if (d && d !== 'all') map[d] = { reports: 1, inputs: 0 };
    }
    return map;
  }, [activityByDate, dates]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYm.year, viewYm.month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYm.year, viewYm.month + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIsoDate(viewYm.year, viewYm.month, d), day: d });
    }
    return cells;
  }, [viewYm.year, viewYm.month]);

  const yearOptions = useMemo(() => {
    const nowY = new Date().getUTCFullYear();
    const yrs = new Set<number>([nowY - 1, nowY, viewYm.year]);
    for (const d of Object.keys(effectiveActivity)) {
      const y = Number(d.slice(0, 4));
      if (Number.isFinite(y) && y > 1900) yrs.add(y);
    }
    return [...yrs].sort((a, b) => a - b);
  }, [effectiveActivity, viewYm.year]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const selectedActivity = !isLatest ? effectiveActivity[value] : undefined;

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYm.year, viewYm.month + delta, 1));
    setViewYm({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  };

  return (
    <section className="timeline-scrubber" aria-label="Health time-travel timeline">
      {calendarOpen && (
        <div className="scrubber-calendar" role="region" aria-label="Health records calendar">
          <div className="cal-header">
            <button
              type="button"
              className="cal-nav"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft size={14} />
            </button>

            <div className="cal-ym-selects">
              <select
                aria-label="Calendar month"
                value={viewYm.month}
                onChange={(e) => setViewYm((ym) => ({ ...ym, month: Number(e.target.value) }))}
              >
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="Calendar year"
                value={viewYm.year}
                onChange={(e) => setViewYm((ym) => ({ ...ym, year: Number(e.target.value) }))}
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="cal-nav"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="cal-grid">
            {calendarCells.map((cell, i) => {
              if (!cell) return <span key={`pad-${i}`} className="cal-pad" aria-hidden="true" />;
              const act = effectiveActivity[cell.iso];
              const hasReport = (act?.reports ?? 0) > 0;
              const hasInput = (act?.inputs ?? 0) > 0;
              const isSelected = !isLatest && value === cell.iso;
              const isToday = cell.iso === todayIso;
              const parts: string[] = [formatFullDate(cell.iso)];
              if (hasReport) parts.push(`${act!.reports} report${act!.reports > 1 ? 's' : ''}`);
              if (hasInput) parts.push(`${act!.inputs} user input${act!.inputs > 1 ? 's' : ''}`);
              if (!hasReport && !hasInput) parts.push('Select to view state on this date');

              return (
                <button
                  key={cell.iso}
                  type="button"
                  className="cal-day"
                  data-selected={isSelected ? 'true' : undefined}
                  data-today={isToday ? 'true' : undefined}
                  data-has-data={hasReport || hasInput ? 'true' : undefined}
                  aria-pressed={isSelected}
                  aria-label={parts.join(' · ')}
                  title={parts.join(' · ')}
                  onClick={() => onChange(cell.iso)}
                >
                  <span>{cell.day}</span>
                  {(hasReport || hasInput) && (
                    <i className="cal-dots" aria-hidden="true">
                      {hasReport && <b className="dot-report" />}
                      {hasInput && <b className="dot-input" />}
                    </i>
                  )}
                </button>
              );
            })}
          </div>

          <div className="cal-footer">
            <div className="cal-legend">
              <span>
                <b className="dot-report" /> Report
              </span>
              <span>
                <b className="dot-input" /> User input
              </span>
            </div>
            <button
              type="button"
              className="cal-latest-btn"
              onClick={() => {
                onChange('all');
                if (latestRecordedDate) setViewYm(parseYearMonth(latestRecordedDate));
              }}
            >
              Latest
            </button>
          </div>

          {!isLatest && (
            <p className="cal-selection-note">
              {selectedActivity
                ? `${formatFullDate(value)}: ${[
                    selectedActivity.reports ? `${selectedActivity.reports} report${selectedActivity.reports > 1 ? 's' : ''}` : '',
                    selectedActivity.inputs ? `${selectedActivity.inputs} user input${selectedActivity.inputs > 1 ? 's' : ''}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}${selectedActivity.labels?.length ? ` (${selectedActivity.labels.slice(0, 2).join(', ')})` : ''}`
                : `Showing records & inputs available through ${formatFullDate(value)}`}
            </p>
          )}
        </div>
      )}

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

        <div className="scrubber-controls-right">
          <button
            type="button"
            className="scrubber-cal-toggle"
            aria-expanded={calendarOpen}
            aria-label={calendarOpen ? 'Hide calendar' : 'Open calendar view'}
            title="Calendar view"
            onClick={() => setCalendarOpen((v) => !v)}
          >
            <CalendarDays size={13} aria-hidden="true" />
            <span>Calendar</span>
          </button>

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
