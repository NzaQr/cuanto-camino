import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Delete02Icon,
  PencilEdit01Icon,
  Search01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import type { SavedSearch } from '../types.ts';
import { MAX_NAME_LENGTH, shortPlace } from '../storage/savedSearches.ts';
import { formatBudget } from '../walk.ts';
import { flyInto, springPulse } from '../motion.ts';
import './SavedSearches.css';

const CONFIRM_DELETE_MS = 4000;
/** A press that moves less than this is a click, not a drag. */
const DRAG_THRESHOLD_PX = 5;

function walkLabel(s: SavedSearch): string {
  return s.linkedWalk || s.originBudget === s.destBudget
    ? formatBudget(s.unit, s.originBudget)
    : `${formatBudget(s.unit, s.originBudget)} / ${formatBudget(s.unit, s.destBudget)}`;
}

/** Lower case, no accents: "Fútbol" matches "futbol". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function matches(s: SavedSearch, query: string): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  const haystack = fold(`${s.name} ${s.originName} ${s.destName}`);
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

/**
 * A small card with the name and the route flies from the save form into the
 * "Guardadas" tab label, which then pulses with a spring.
 */
export function flySavedSearch(search: SavedSearch, from: DOMRect, label: HTMLElement) {
  const ghost = document.createElement('div');
  ghost.className = 'saved-ghost';
  const name = document.createElement('div');
  name.className = 'saved-ghost-name';
  name.textContent = search.name;
  const route = document.createElement('div');
  route.className = 'saved-ghost-route';
  for (const [cls, text] of [
    ['origin', shortPlace(search.originName)],
    ['dest', shortPlace(search.destName)],
  ]) {
    const dot = document.createElement('i');
    dot.className = `saved-dot ${cls}`;
    const span = document.createElement('span');
    span.textContent = text;
    route.append(dot, span);
  }
  ghost.append(name, route);
  flyInto({ from, to: label, ghost }).then(() => springPulse(label));
}

/** Direction from origin to destination, drawn as a curve in a small box. */
function RouteSketch({ search }: { search: SavedSearch }) {
  const dx = search.destination.lng - search.origin.lng;
  const dy = -(search.destination.lat - search.origin.lat);
  const len = Math.hypot(dx, dy);
  const cx = 120;
  const cy = 40;
  if (len < 1e-6) {
    // Origin and destination are the same point: no direction to draw.
    // Both dots side by side, so the origin does not hide under the destination.
    return (
      <svg className="saved-sketch" viewBox="0 0 240 80" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <circle cx={cx - 9} cy={cy} r="6" className="saved-sketch-dot origin" />
        <circle cx={cx + 9} cy={cy} r="6" className="saved-sketch-dot dest" />
      </svg>
    );
  }
  const ux = dx / len;
  const uy = dy / len;
  const r = Math.min(88 / Math.max(Math.abs(ux), 0.01), 24 / Math.max(Math.abs(uy), 0.01), 90);
  const a = { x: cx - ux * r, y: cy - uy * r };
  const b = { x: cx + ux * r, y: cy + uy * r };
  const bend = { x: (a.x + b.x) / 2 - uy * 16, y: (a.y + b.y) / 2 + ux * 16 };
  return (
    <svg className="saved-sketch" viewBox="0 0 240 80" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path d={`M${a.x},${a.y} Q${bend.x},${bend.y} ${b.x},${b.y}`} className="saved-sketch-line" />
      <circle cx={a.x} cy={a.y} r="6" className="saved-sketch-dot origin" />
      <circle cx={b.x} cy={b.y} r="6" className="saved-sketch-dot dest" />
    </svg>
  );
}

interface SavedCardProps {
  search: SavedSearch;
  isActive: boolean;
  onLoad: (search: SavedSearch) => void;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
}

function SavedCard({ search, isActive, onLoad, onRename, onRemove }: SavedCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(search.name);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const t = window.setTimeout(() => setConfirming(false), CONFIRM_DELETE_MS);
    return () => window.clearTimeout(t);
  }, [confirming]);

  function startEdit() {
    setDraft(search.name);
    setEditing(true);
  }

  function commitEdit() {
    const name = draft.trim();
    if (name && name !== search.name) onRename(search.id, name);
    setEditing(false);
  }

  function handleEditKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditing(false);
    }
  }

  return (
    <li className={`saved-card${isActive ? ' is-active' : ''}`} aria-current={isActive ? 'true' : undefined}>
      <RouteSketch search={search} />

      <div className="saved-card-name">
        {editing ? (
          <div className="saved-edit-row">
            <input
              className="saved-edit-input"
              type="text"
              value={draft}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleEditKey}
              aria-label="Nuevo nombre"
              enterKeyHint="done"
              autoFocus
            />
            <button
              type="button"
              className="saved-icon-btn confirm"
              onClick={commitEdit}
              disabled={!draft.trim()}
              aria-label="Guardar nombre"
            >
              <HugeiconsIcon icon={Tick02Icon} size={16} color="currentColor" strokeWidth={2} />
            </button>
          </div>
        ) : (
          <h3 className="saved-name" title={search.name}>
            {search.name}
          </h3>
        )}
      </div>

      <div className="saved-places">
        <p className="saved-place" title={search.originName}>
          <span className="saved-dot origin" aria-hidden="true" />
          <span className="saved-place-text">{shortPlace(search.originName)}</span>
        </p>
        <p className="saved-place" title={search.destName}>
          <span className="saved-dot dest" aria-hidden="true" />
          <span className="saved-place-text">{shortPlace(search.destName)}</span>
        </p>
      </div>

      <div className="saved-meta">
        <span className="saved-chip">Caminata {walkLabel(search)}</span>
      </div>

      <div className="saved-actions">
        <button type="button" className="saved-load" onClick={() => onLoad(search)}>
          Ver líneas
        </button>
        <button
          type="button"
          className="saved-icon-btn"
          onClick={editing ? () => setEditing(false) : startEdit}
          aria-label={editing ? 'Cancelar' : `Renombrar ${search.name}`}
        >
          <HugeiconsIcon
            icon={editing ? Cancel01Icon : PencilEdit01Icon}
            size={15}
            color="currentColor"
            strokeWidth={1.75}
          />
        </button>
        {/* The trash button keeps its slot. The confirm button lies over the
            row from the right, so neither showing it nor its timeout moves
            the other buttons. */}
        <button
          type="button"
          className="saved-icon-btn danger"
          onClick={() => setConfirming(true)}
          aria-label={`Borrar ${search.name}`}
          tabIndex={confirming ? -1 : undefined}
          aria-hidden={confirming || undefined}
        >
          <HugeiconsIcon icon={Delete02Icon} size={15} color="currentColor" strokeWidth={1.75} />
        </button>
        {confirming ? (
          <button
            type="button"
            className="saved-confirm-delete"
            onClick={() => onRemove(search.id)}
            aria-label={`Confirmar borrar ${search.name}`}
            autoFocus
          >
            ¿Borrar?
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Above this speed (px/ms) a release goes to the next card, not the nearest. */
const FLICK_SPEED = 0.35;

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * Horizontal deck behaviour: mouse drag, arrows and a progress bar. Touch and
 * trackpads scroll natively with CSS snapping.
 *
 * A drag or an arrow turns snapping off on the element itself (no React state,
 * so it is off from the first frame), moves the deck, and settles on a card
 * with its own rAF animation. Only the last frame of that animation turns
 * snapping back on, at an exact card position, so nothing can cut the
 * animation or fight the mouse. A new press cancels any settle in progress.
 */
function useDeck(deckRef: React.RefObject<HTMLUListElement | null>, itemCount: number) {
  const [edges, setEdges] = useState({ canPrev: false, canNext: false });
  const trackRef = useRef<HTMLSpanElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<{
    id: number;
    startX: number;
    startLeft: number;
    lastX: number;
    lastT: number;
    velocity: number;
    moved: boolean;
  } | null>(null);
  const frame = useRef(0);
  /** Card the deck is going to; repeated arrow clicks add up from here. */
  const target = useRef(0);
  const suppressClick = useRef(false);

  const measure = useCallback(() => {
    const el = deckRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const canPrev = el.scrollLeft > 2;
    const canNext = el.scrollLeft < max - 2;
    setEdges((e) => (e.canPrev === canPrev && e.canNext === canNext ? e : { canPrev, canNext }));
    const thumb = thumbRef.current;
    if (thumb && el.scrollWidth) {
      const ratio = el.clientWidth / el.scrollWidth;
      thumb.style.width = `${ratio * 100}%`;
      thumb.style.transform = `translateX(${(el.scrollLeft / el.clientWidth) * 100}%)`;
    }
  }, [deckRef]);

  useLayoutEffect(() => {
    const el = deckRef.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', measure);
      cancelAnimationFrame(frame.current);
    };
  }, [deckRef, measure, itemCount]);

  // The progress bar mounts after the first measure; size its thumb then.
  const hasNav = edges.canPrev || edges.canNext;
  useLayoutEffect(() => {
    if (hasNav) measure();
  }, [hasNav, measure]);

  /** Distance between the starts of two cards. */
  function step(el: HTMLElement): number {
    const cards = el.children;
    if (cards.length < 2) return el.clientWidth;
    return (cards[1] as HTMLElement).offsetLeft - (cards[0] as HTMLElement).offsetLeft;
  }

  function lastIndex(el: HTMLElement): number {
    return Math.max(0, el.children.length - 1);
  }

  function freeScroll(el: HTMLElement) {
    cancelAnimationFrame(frame.current);
    el.classList.add('is-free');
  }

  function settle(el: HTMLElement, index: number) {
    freeScroll(el);
    const i = Math.min(lastIndex(el), Math.max(0, index));
    target.current = i;
    const max = el.scrollWidth - el.clientWidth;
    const to = Math.min(max, i * step(el));
    const from = el.scrollLeft;
    const distance = Math.abs(to - from);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A response to a press or a release: under 300ms, longer for longer trips.
    const duration = reduce ? 0 : Math.min(300, Math.max(180, distance * 0.7));
    const start = performance.now();
    const tick = (now: number) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1;
      el.scrollLeft = from + (to - from) * easeOutCubic(t);
      if (t < 1) {
        frame.current = requestAnimationFrame(tick);
      } else {
        el.scrollLeft = to;
        el.classList.remove('is-free');
      }
    };
    frame.current = requestAnimationFrame(tick);
  }

  function go(direction: 1 | -1) {
    const el = deckRef.current;
    if (!el) return;
    // While a settle runs, the next click counts from where it is going.
    const busy = el.classList.contains('is-free');
    const from = busy ? target.current : Math.round(el.scrollLeft / step(el));
    settle(el, from + direction);
  }

  function onPointerDown(e: React.PointerEvent<HTMLUListElement>) {
    suppressClick.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('input, textarea')) return;
    const el = deckRef.current;
    if (!el) return;
    // Catch the deck where it is, also in the middle of a settle.
    cancelAnimationFrame(frame.current);
    const now = performance.now();
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      lastX: e.clientX,
      lastT: now,
      velocity: 0,
      moved: false,
    };
  }

  function onPointerMove(e: React.PointerEvent<HTMLUListElement>) {
    const d = drag.current;
    const el = deckRef.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dx = e.clientX - d.startX;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      d.moved = true;
      suppressClick.current = true;
      el.setPointerCapture(e.pointerId);
      freeScroll(el);
      el.classList.add('is-dragging');
    }
    const now = performance.now();
    const dt = now - d.lastT;
    if (dt > 0) {
      // Smoothed speed of the pointer, for the flick on release.
      d.velocity = 0.8 * ((e.clientX - d.lastX) / dt) + 0.2 * d.velocity;
      d.lastX = e.clientX;
      d.lastT = now;
    }
    el.scrollLeft = d.startLeft - dx;
  }

  function endDrag(e: React.PointerEvent<HTMLUListElement>) {
    const d = drag.current;
    const el = deckRef.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!el) return;
    if (!d.moved) {
      // A press that did not move: settle only if it stopped a settle.
      if (el.classList.contains('is-free')) settle(el, target.current);
      return;
    }
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.classList.remove('is-dragging');
    const s = step(el);
    const position = el.scrollLeft / s;
    // A pause before the release is not a flick.
    const stale = performance.now() - d.lastT > 80;
    const v = stale ? 0 : d.velocity;
    const index =
      v < -FLICK_SPEED ? Math.ceil(position) : v > FLICK_SPEED ? Math.floor(position) : Math.round(position);
    settle(el, index);
  }

  /** A drag must not also press the button under the mouse. */
  function onClickCapture(e: React.MouseEvent) {
    if (suppressClick.current) {
      suppressClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }

  return {
    ...edges,
    go,
    trackRef,
    thumbRef,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onLostPointerCapture: endDrag,
      onClickCapture,
    },
  };
}

interface SavedSearchesProps {
  searches: SavedSearch[];
  activeId: string | null;
  onLoad: (search: SavedSearch) => void;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
}

/** The "Guardadas" view: a search box and a horizontal deck of cards. */
function SavedSearches({ searches, activeId, onLoad, onRename, onRemove }: SavedSearchesProps) {
  const [query, setQuery] = useState('');
  const deckRef = useRef<HTMLUListElement>(null);
  const shown = searches.filter((s) => matches(s, query));
  const deck = useDeck(deckRef, shown.length);

  // A new query starts at the first match.
  useEffect(() => {
    deckRef.current?.scrollTo({ left: 0 });
  }, [query]);

  if (searches.length === 0) {
    return (
      <div className="saved-view">
        <p className="saved-empty">
          Todavía no guardaste ninguna búsqueda. Marcá origen y destino y tocá el botón de guardar.
        </p>
      </div>
    );
  }

  return (
    <div className="saved-view">
      <label className="saved-search">
        <HugeiconsIcon icon={Search01Icon} size={16} color="currentColor" strokeWidth={1.75} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre o dirección"
          aria-label="Buscar en guardadas"
          enterKeyHint="search"
        />
        {query ? (
          <button type="button" className="saved-search-clear" onClick={() => setQuery('')} aria-label="Borrar búsqueda">
            <HugeiconsIcon icon={Cancel01Icon} size={14} color="currentColor" strokeWidth={2} />
          </button>
        ) : null}
      </label>

      {shown.length === 0 ? (
        <p className="saved-empty">Ninguna guardada coincide con «{query.trim()}».</p>
      ) : (
        <>
          <ul
            ref={deckRef}
            className="saved-deck"
            aria-label="Búsquedas guardadas"
            {...deck.handlers}
          >
            {shown.map((s) => (
              <SavedCard
                key={s.id}
                search={s}
                isActive={s.id === activeId}
                onLoad={onLoad}
                onRename={onRename}
                onRemove={onRemove}
              />
            ))}
          </ul>

          {deck.canPrev || deck.canNext ? (
            <div className="saved-nav">
              <button
                type="button"
                className="saved-nav-btn"
                onClick={() => deck.go(-1)}
                disabled={!deck.canPrev}
                aria-label="Anterior"
              >
                <HugeiconsIcon icon={ArrowLeft01Icon} size={16} color="currentColor" strokeWidth={2} />
              </button>
              <span className="saved-track" aria-hidden="true" ref={deck.trackRef}>
                <span className="saved-thumb" ref={deck.thumbRef} />
              </span>
              <button
                type="button"
                className="saved-nav-btn"
                onClick={() => deck.go(1)}
                disabled={!deck.canNext}
                aria-label="Siguiente"
              >
                <HugeiconsIcon icon={ArrowRight01Icon} size={16} color="currentColor" strokeWidth={2} />
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default SavedSearches;
