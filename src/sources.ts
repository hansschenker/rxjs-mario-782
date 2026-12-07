import { animationFrames, filter, fromEvent, map, merge, Observable, tap } from 'rxjs';
import { isArrow } from './model';
import type { Action, ArrowKey, Viewport } from './model';
import { toTickActions } from './workflow';

export const measure = (stage: HTMLElement): Viewport => ({
  width: stage.clientWidth, height: stage.clientHeight,
});

const keyboardActions = (): Observable<Action> =>
  merge(
    fromEvent<KeyboardEvent>(window, 'keydown'),
    fromEvent<KeyboardEvent>(window, 'keyup'),
  ).pipe(
    filter((event): event is KeyboardEvent & { key: ArrowKey } => isArrow(event.key)),
    // Boundary effect: suppress browser scrolling, not game computation.
    tap(event => event.preventDefault()),
    map((event): Action => ({
      type: 'key', key: event.key, pressed: event.type === 'keydown',
    })),
  );

const clearKeyActions = (): Observable<Action> =>
  merge(
    fromEvent(window, 'blur'),
    fromEvent(document, 'visibilitychange').pipe(filter(() => document.hidden)),
  ).pipe(map((): Action => ({ type: 'clearKeys' })));

const resizeActions = (stage: HTMLElement): Observable<Action> =>
  new Observable<Action>(subscriber => {
    const emit = () => subscriber.next({ type: 'resize', viewport: measure(stage) });
    const observer = new ResizeObserver(emit);
    observer.observe(stage);
    emit();
    return () => observer.disconnect();
  });

export const createActions = (
  stage: HTMLElement,
  reset: HTMLButtonElement,
): Observable<Action> => {
  const elapsed$ = animationFrames().pipe(map(frame => frame.elapsed));
  return merge(
    keyboardActions(),
    clearKeyActions(),
    resizeActions(stage),
    fromEvent(reset, 'click').pipe(map((): Action => ({ type: 'reset' }))),
    toTickActions(elapsed$),
  );
};
