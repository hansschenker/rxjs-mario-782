/**
 * Adapted from Reactive-Extensions/RxJS examples/mario/index.js.
 * Copyright (c) Microsoft. All rights reserved.
 * Original sample by Daniel Fudala; based on Mario.elm.
 * Licensed under Apache-2.0. See LICENSE and NOTICE.
 *
 * Modified: typed immutable model, explicit actions and pure MVU reducer.
 */

export type ArrowKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown';
export type Direction = 'left' | 'right';
export type Arrows = Readonly<{ x: number; y: number }>;
export type Viewport = Readonly<{ width: number; height: number }>;
export type Mario = Readonly<{
  x: number; y: number; vx: number; vy: number; dir: Direction;
}>;

export type Model = Readonly<{
  mario: Mario;
  keys: ReadonlySet<ArrowKey>;
  viewport: Viewport;
}>;

export type Action =
  | Readonly<{ type: 'key'; key: ArrowKey; pressed: boolean }>
  | Readonly<{ type: 'clearKeys' }>
  | Readonly<{ type: 'tick'; dt: number }>
  | Readonly<{ type: 'resize'; viewport: Viewport }>
  | Readonly<{ type: 'reset' }>;

export const initialMario = (): Mario => ({
  x: 0, y: 0, vx: 0, vy: 0, dir: 'right',
});

export const initialModel = (viewport: Viewport): Model => ({
  mario: initialMario(), keys: new Set<ArrowKey>(), viewport: { ...viewport },
});

export const isArrow = (key: string): key is ArrowKey =>
  key === 'ArrowLeft' || key === 'ArrowRight' ||
  key === 'ArrowUp' || key === 'ArrowDown';

export const toArrows = (keys: ReadonlySet<ArrowKey>): Arrows => ({
  x: Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
  y: Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown')),
});

// Preserve the original units: one dt unit is 20 ms, not one second.
export const physics = (dt: number) => (m: Mario): Mario => ({
  ...m, x: m.x + dt * m.vx, y: Math.max(0, m.y + dt * m.vy),
});

export const walk = (keys: Arrows) => (m: Mario): Mario => ({
  ...m,
  vx: keys.x,
  dir: keys.x < 0 ? 'left' : keys.x > 0 ? 'right' : m.dir,
});

export const gravity = (dt: number) => (m: Mario): Mario =>
  m.y > 0 ? { ...m, vy: m.vy - dt / 4 } : m;

export const jump = (keys: Arrows) => (m: Mario): Mario =>
  keys.y > 0 && m.y === 0 ? { ...m, vy: 5 } : m;

// RxJS 4 used right-to-left compose(jump, gravity, walk, physics).
// Express the same execution order explicitly: physics -> walk -> gravity -> jump.
export const step = (dt: number, keys: Arrows) => (m: Mario): Mario =>
  jump(keys)(gravity(dt)(walk(keys)(physics(dt)(m))));

const sameMario = (a: Mario, b: Mario): boolean =>
  a.x === b.x && a.y === b.y && a.vx === b.vx && a.vy === b.vy && a.dir === b.dir;

export const update = (model: Model, action: Action): Model => {
  switch (action.type) {
    case 'key': {
      if (model.keys.has(action.key) === action.pressed) return model;
      const keys = new Set(model.keys);
      if (action.pressed) keys.add(action.key);
      else keys.delete(action.key);
      return { ...model, keys };
    }
    case 'clearKeys':
      return model.keys.size === 0 ? model : { ...model, keys: new Set<ArrowKey>() };
    case 'resize':
      return model.viewport.width === action.viewport.width &&
        model.viewport.height === action.viewport.height
        ? model : { ...model, viewport: { ...action.viewport } };
    case 'reset':
      return initialModel(model.viewport);
    case 'tick': {
      if (!Number.isFinite(action.dt) || action.dt <= 0) return model;
      const mario = step(action.dt, toArrows(model.keys))(model.mario);
      return sameMario(model.mario, mario) ? model : { ...model, mario };
    }
  }
};
