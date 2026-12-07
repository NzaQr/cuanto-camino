import React, { useLayoutEffect, useRef } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Bookmark02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { prefersReducedMotion } from '../motion.ts';
import './PanelTabs.css';

export type PanelView = 'search' | 'saved';

const VIEWS: PanelView[] = ['search', 'saved'];
const HEIGHT_MS = 240;
/** --ease-out in index.css. WAAPI cannot read a CSS variable. */
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

interface PanelTabsProps {
  view: PanelView;
  onViewChange: (view: PanelView) => void;
  search: React.ReactNode;
  saved: React.ReactNode;
  /** The "Guardadas" label. A save flies into it and it pulses on landing. */
  savedLabelRef: React.Ref<HTMLSpanElement>;
}

/**
 * "Buscar | Guardadas" tabs at the top of the panel.
 *
 * The two views share one stage. The active view stays in the flow; the other
 * one is taken out of the flow, fades and moves a little to the side it
 * belongs to (search on the left, saved on the right). The stage height is
 * animated from the old height to the new one, so the panel (and the mobile
 * sheet) grows or shrinks smoothly instead of jumping.
 */
function PanelTabs({ view, onViewChange, search, saved, savedLabelRef }: PanelTabsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  /** The last switch came from the keyboard: it changes with no motion. */
  const instant = useRef(false);
  const lastHeight = useRef<number | null>(null);
  const tabRefs = useRef<Record<PanelView, HTMLButtonElement | null>>({ search: null, saved: null });

  // Keep the last settled height. ResizeObserver runs after layout, so when the
  // view changes this still holds the height of the old view.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    lastHeight.current = stage.offsetHeight;
    const ro = new ResizeObserver(() => {
      if (!stage.getAnimations().length) lastHeight.current = stage.offsetHeight;
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const from = lastHeight.current;
    if (!stage || from === null) return;
    const to = stage.offsetHeight;
    lastHeight.current = to;
    const root = rootRef.current;
    if (instant.current && root) {
      // `data-instant` turns the CSS transitions off. The offsetHeight read
      // above has already applied the new view with it on, so removing it on
      // the next frame starts no transition.
      instant.current = false;
      stage.getAnimations().forEach((a) => a.cancel());
      requestAnimationFrame(() => root.removeAttribute('data-instant'));
      return;
    }
    if (from === to || prefersReducedMotion()) return;
    stage.getAnimations().forEach((a) => a.cancel());
    stage.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: HEIGHT_MS,
      easing: EASE_OUT,
    });
  }, [view]);

  /**
   * Keyboard switches (arrow keys, and Enter or Space on a tab) happen with no
   * motion: keyboard actions repeat, and an animation makes them feel slow.
   */
  function select(next: PanelView, fromKeyboard: boolean) {
    if (next === view) return;
    if (fromKeyboard) {
      instant.current = true;
      rootRef.current?.setAttribute('data-instant', '');
    }
    onViewChange(next);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = VIEWS[(VIEWS.indexOf(view) + (e.key === 'ArrowRight' ? 1 : VIEWS.length - 1)) % VIEWS.length];
    select(next, true);
    tabRefs.current[next]?.focus();
  }

  const tab = (v: PanelView, label: string, icon: typeof Search01Icon, labelRef?: React.Ref<HTMLSpanElement>) => (
    <button
      ref={(el) => {
        tabRefs.current[v] = el;
      }}
      type="button"
      role="tab"
      id={`panel-tab-${v}`}
      aria-controls={`panel-view-${v}`}
      aria-selected={view === v}
      tabIndex={view === v ? 0 : -1}
      className="panel-tab"
      // detail is 0 for a click made with Enter or Space.
      onClick={(e) => select(v, e.detail === 0)}
    >
      <HugeiconsIcon icon={icon} size={16} color="currentColor" strokeWidth={1.75} />
      <span className="panel-tab-label" ref={labelRef}>
        {label}
      </span>
    </button>
  );

  const pane = (v: PanelView, content: React.ReactNode) => {
    const off = view !== v;
    return (
      <div
        role="tabpanel"
        id={`panel-view-${v}`}
        aria-labelledby={`panel-tab-${v}`}
        className={`panel-view panel-view--${v}${off ? ' is-off' : ''}`}
        {...((off ? { inert: '' } : {}) as React.HTMLAttributes<HTMLDivElement>)}
      >
        {content}
      </div>
    );
  };

  return (
    <div className="panel-tabs-root" ref={rootRef}>
      <div className="panel-tabs" role="tablist" aria-label="Secciones" data-active={view} onKeyDown={handleKeyDown}>
        <span className="panel-tabs-pill" aria-hidden="true" />
        {tab('search', 'Buscar', Search01Icon)}
        {tab('saved', 'Guardadas', Bookmark02Icon, savedLabelRef)}
      </div>
      <div className="panel-stage" ref={stageRef}>
        {pane('search', search)}
        {pane('saved', saved)}
      </div>
    </div>
  );
}

export default PanelTabs;
