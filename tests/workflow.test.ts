import { Observable, Subject } from 'rxjs';
import { TestScheduler } from 'rxjs/testing';
import { describe, expect, it } from 'vitest';
import { initialModel } from '../src/model';
import type { Action, Model } from '../src/model';
import { createGameModel, toTickActions } from '../src/workflow';

describe('frame and connection policies', () => {
  it('uses elapsed frame time, caps long gaps, and ignores duplicate timestamps', () => {
    new TestScheduler((a, b) => expect(a).toEqual(b)).run(({ cold, expectObservable }) => {
      const elapsed$ = cold('-a-b-c-d-|', { a: 0, b: 16, c: 100, d: 100 });
      expectObservable(toTickActions(elapsed$)).toBe('---x-y---|', {
        x: { type: 'tick', dt: 0.8 },
        y: { type: 'tick', dt: 2.5 },
      });
    });
  });

  it('does no work until connected, shares one execution, replays state, and tears down', () => {
    const input = new Subject<Action>();
    let connections = 0;
    let closures = 0;
    const actions$ = new Observable<Action>(subscriber => {
      connections++;
      const inner = input.subscribe(value => subscriber.next(value));
      return () => { inner.unsubscribe(); closures++; };
    });
    const initial = initialModel({ width: 800, height: 400 });
    const model$ = createGameModel(actions$, initial);
    expect(connections).toBe(0);
    const a: Model[] = [];
    const b: Model[] = [];
    const first = model$.subscribe(m => a.push(m));
    expect(a).toEqual([initial]);
    input.next({ type: 'key', key: 'ArrowRight', pressed: true });
    input.next({ type: 'tick', dt: 1 });
    const second = model$.subscribe(m => b.push(m));
    expect(connections).toBe(1);
    expect(b[0]).toBe(a.at(-1));
    input.next({ type: 'tick', dt: 1 });
    expect(a.at(-1)?.mario.x).toBe(1);
    expect(b.at(-1)).toBe(a.at(-1));
    first.unsubscribe();
    expect(closures).toBe(0);
    second.unsubscribe();
    expect(closures).toBe(1);
    const third = model$.subscribe(m => expect(m).toBe(initial));
    expect(connections).toBe(2);
    third.unsubscribe();
    expect(closures).toBe(2);
  });
});
