import { distinctUntilChanged, filter, map, pairwise, scan, shareReplay, startWith } from 'rxjs';
import type { Observable } from 'rxjs';
import { update } from './model';
import type { Action, Model } from './model';

export const MAX_FRAME_MS = 50;
export const ORIGINAL_TIME_UNIT_MS = 20;

/** First-order transformer: elapsed milliseconds -> frame actions.
 * Clamp long gaps after a suspended/background tab; no wall-clock read in update.
 */
export const toTickActions = (elapsed$: Observable<number>): Observable<Action> =>
  elapsed$.pipe(
    startWith(0),
    pairwise(),
    map(([previous, current]) => current - previous),
    filter(ms => Number.isFinite(ms) && ms > 0),
    map((ms): Action => ({
      type: 'tick',
      dt: Math.min(ms, MAX_FRAME_MS) / ORIGINAL_TIME_UNIT_MS,
    })),
  );

/** Cold description until connected; one shared state machine per active group.
 * The last disconnection tears down upstream actions. A non-completed source
 * starts with the seed again on reconnection. Completion retains the last value.
 */
export const createGameModel = (actions$: Observable<Action>, initial: Model): Observable<Model> =>
  actions$.pipe(
    scan(update, initial),
    startWith(initial),
    distinctUntilChanged(),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
