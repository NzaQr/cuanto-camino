/** Small Web Animations helpers shared by the panel. */

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Keyframes of a damped spring around scale 1, given an initial velocity.
 * Sampled at 60 fps until it settles, so the duration follows the physics.
 */
function springScaleFrames(velocity: number, stiffness = 420, damping = 16): { frames: Keyframe[]; duration: number } {
  const dt = 1 / 60;
  let x = 0;
  let v = velocity;
  const values: number[] = [0];
  for (let i = 0; i < 120; i++) {
    const a = -stiffness * x - damping * v;
    v += a * dt;
    x += v * dt;
    values.push(x);
    if (i > 10 && Math.abs(x) < 0.001 && Math.abs(v) < 0.01) break;
  }
  values[values.length - 1] = 0;
  return {
    frames: values.map((d) => ({ transform: `scale(${(1 + d).toFixed(4)})` })),
    duration: (values.length - 1) * dt * 1000,
  };
}

/** A soft spring "pulse": the element grows a little and settles back. No rotation. */
export function springPulse(el: Element, velocity = 3.2) {
  if (prefersReducedMotion()) return;
  const { frames, duration } = springScaleFrames(velocity);
  el.animate(frames, { duration, easing: 'linear' });
}

/**
 * Flies a ghost element from a source rect into a target element on a gentle
 * curve, then resolves. On mobile the panel is inside a modal <dialog> in the
 * top layer, so the ghost goes into that dialog; the offset of its containing
 * block is measured so `position: fixed` lines up in both layouts.
 */
export function flyInto(opts: {
  from: DOMRect;
  to: Element;
  ghost: HTMLElement;
  arc?: number;
  duration?: number;
}): Promise<void> {
  const { from, to, ghost, arc = 60, duration = 620 } = opts;
  if (prefersReducedMotion()) return Promise.resolve();

  const host = (to.closest('dialog') as HTMLElement | null) ?? document.body;
  ghost.style.cssText +=
    ';position:fixed;left:0;top:0;margin:0;pointer-events:none;z-index:2147483000;transform-origin:center;';
  host.appendChild(ghost);

  const box = ghost.getBoundingClientRect(); // left/top = containing block offset
  const t = to.getBoundingClientRect();
  const sx = from.left + from.width / 2 - box.width / 2 - box.left;
  const sy = from.top + from.height / 2 - box.height / 2 - box.top;
  const ex = t.left + t.width / 2 - box.width / 2 - box.left;
  const ey = t.top + t.height / 2 - box.height / 2 - box.top;
  // Control point near the start column and the end row: the ghost rises
  // first, then slides sideways into the target, so it never overshoots it.
  const mx = sx + (ex - sx) * 0.2;
  const my = sy + (ey - sy) * 0.8 - arc * 0.25;
  const s0 = Math.min(1.3, Math.max(0.8, from.width / box.width));
  const s1 = Math.max(0.12, (t.height / box.height) * 0.9);

  const frames: Keyframe[] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const p = i / N;
    const x = (1 - p) ** 2 * sx + 2 * (1 - p) * p * mx + p ** 2 * ex;
    const y = (1 - p) ** 2 * sy + 2 * (1 - p) * p * my + p ** 2 * ey;
    const s = s0 + (s1 - s0) * p ** 1.4;
    frames.push({
      offset: p,
      transform: `translate(${x}px, ${y}px) scale(${s})`,
      opacity: p < 0.08 ? p / 0.08 : p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1,
    });
  }
  const anim = ghost.animate(frames, {
    duration,
    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
    fill: 'forwards',
  });
  return anim.finished
    .catch(() => undefined)
    .then(() => {
      ghost.remove();
    });
}
