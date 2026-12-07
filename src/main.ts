import { filter, fromEvent, map, takeUntil } from 'rxjs';
import { initialModel } from './model';
import { createActions, measure } from './sources';
import { createRenderer, toView } from './view';
import { createGameModel } from './workflow';

const requireElement = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error('Missing DOM element: ' + selector);
  return element;
};

export const mountGame = (): (() => void) => {
  const stage = requireElement<HTMLElement>('#stage');
  const runner = requireElement<HTMLElement>('#runner');
  const status = requireElement<HTMLElement>('#status');
  const reset = requireElement<HTMLButtonElement>('#reset');

  // Description: no keyboard listeners, frames or ResizeObserver until connection.
  const actions$ = createActions(stage, reset);
  const model$ = createGameModel(actions$, initialModel(measure(stage)));
  const view$ = model$.pipe(map(toView));
  const close$ = fromEvent<PageTransitionEvent>(window, 'pagehide').pipe(
    filter(event => !event.persisted),
  );

  // Connection + effect: the sole application subscription.
  const connection = view$.pipe(takeUntil(close$)).subscribe({
    next: createRenderer(runner, status),
    error: error => {
      console.error(error);
      status.textContent = 'Game stopped. Reload to reconnect.';
    },
  });

  // Closing the last connection releases every listener, frame and observer.
  return () => connection.unsubscribe();
};

const close = mountGame();
if (import.meta.hot) import.meta.hot.dispose(close);
