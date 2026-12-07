import { describe, expect, it } from 'vitest';
import { initialMario, initialModel, step, toArrows, update } from '../src/model';
import type { ArrowKey, Mario } from '../src/model';
import { toView } from '../src/view';

const viewport = { width: 800, height: 400 };
const keys = (...values: ArrowKey[]): ReadonlySet<ArrowKey> => new Set(values);

describe('original Mario physics', () => {
  it('retains the right-to-left composition order of RxJS 4', () => {
    const first = step(1, { x: 1, y: 1 })(initialMario());
    expect(first).toEqual({ x: 0, y: 0, vx: 1, vy: 5, dir: 'right' });
    expect(step(1, { x: 1, y: 1 })(first)).toEqual({
      x: 1, y: 5, vx: 1, vy: 4.75, dir: 'right',
    });
  });

  it('cancels opposite arrows and retains facing when stopped', () => {
    expect(toArrows(keys('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown')))
      .toEqual({ x: 0, y: 0 });
    const left = step(1, { x: -1, y: 0 })(initialMario());
    const stopped = step(1, { x: 0, y: 0 })(left);
    expect(stopped).toMatchObject({ x: -1, vx: 0, dir: 'left' });
  });

  it('lands at the floor, never jumps in midair, and auto-jumps when held', () => {
    const falling: Mario = { ...initialMario(), y: 1, vy: -2 };
    expect(step(1, { x: 0, y: 0 })(falling).y).toBe(0);
    expect(step(1, { x: 0, y: 1 })(falling)).toMatchObject({ y: 0, vy: 5 });
    const airborne: Mario = { ...initialMario(), y: 10, vy: 1 };
    expect(step(1, { x: 0, y: 1 })(airborne).vy).toBe(0.75);
    let m = initialMario();
    for (let i = 0; i < 1000; i++) {
      m = step(0.8, { x: 1, y: i < 10 ? 1 : 0 })(m);
      expect(m.y).toBeGreaterThanOrEqual(0);
    }
    expect(m.y).toBe(0);
  });
});

describe('pure update and view', () => {
  it('records key state immutably and ignores key repeat', () => {
    const seed = initialModel(viewport);
    const action = { type: 'key', key: 'ArrowRight', pressed: true } as const;
    const pressed = update(seed, action);
    expect(seed.keys.size).toBe(0);
    expect(pressed.keys.has('ArrowRight')).toBe(true);
    expect(update(pressed, action)).toBe(pressed);
    expect(pressed.mario).toBe(seed.mario);
    expect(update(pressed, { ...action, pressed: false }).keys.size).toBe(0);
  });

  it('only tick advances physics; clearKeys prevents stuck input', () => {
    const pressed = update(initialModel(viewport), {
      type: 'key', key: 'ArrowLeft', pressed: true,
    });
    const walking = update(pressed, { type: 'tick', dt: 1 });
    expect(walking.mario.vx).toBe(-1);
    const cleared = update(walking, { type: 'clearKeys' });
    expect(cleared.keys.size).toBe(0);
    expect(update(cleared, { type: 'tick', dt: 1 }).mario.vx).toBe(0);
  });

  it('resize preserves world position; reset preserves viewport and resets input', () => {
    const seed = initialModel(viewport);
    const resized = update(seed, { type: 'resize', viewport: { width: 1000, height: 500 } });
    expect(resized.mario).toBe(seed.mario);
    expect(toView(resized)).toMatchObject({ x: 500, y: 392, pose: 'stand' });
    const changed = update(resized, { type: 'key', key: 'ArrowUp', pressed: true });
    expect(update(changed, { type: 'reset' })).toEqual(initialModel(resized.viewport));
  });

  it('rejects invalid time values and selects jump over walk in the view', () => {
    const seed = initialModel(viewport);
    for (const dt of [0, -1, Infinity, NaN]) expect(update(seed, { type: 'tick', dt })).toBe(seed);
    expect(toView({ ...seed, mario: { ...seed.mario, y: 10, vx: 1 } }).pose).toBe('jump');
  });
});
