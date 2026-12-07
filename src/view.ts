import type { Direction, Model } from './model';

export const GROUND_HEIGHT = 60;
export const AVATAR_HEIGHT = 48;

export type Pose = 'stand' | 'walk' | 'jump';

export type View = Readonly<{
  x: number;
  y: number;
  pose: Pose;
  direction: Direction;
  status: string;
}>;

// Pure projection, independent of the DOM or RxJS.
export const toView = (model: Model): View => {
  const { mario: m, viewport } = model;
  const pose: Pose = m.y > 0 ? 'jump' : m.vx !== 0 ? 'walk' : 'stand';
  return {
    x: m.x + viewport.width / 2,
    y: viewport.height - GROUND_HEIGHT - AVATAR_HEIGHT - m.y,
    pose,
    direction: m.dir,
    status: 'x: ' + Math.round(m.x) + '  |  y: ' + Math.round(m.y) + '  |  ' + pose,
  };
};

/** Rendering is an explicit terminal effect. Avoid restarting walking animation. */
export const createRenderer = (runner: HTMLElement, status: HTMLElement) =>
  (view: View): void => {
    const transform = 'translate3d(' + view.x + 'px, ' + view.y + 'px, 0)';
    if (runner.style.transform !== transform) runner.style.transform = transform;
    if (runner.dataset.pose !== view.pose) runner.dataset.pose = view.pose;
    if (runner.dataset.direction !== view.direction) runner.dataset.direction = view.direction;
    if (status.textContent !== view.status) status.textContent = view.status;
  };
