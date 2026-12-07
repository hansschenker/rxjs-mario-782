# Migration: RxJS 4 to 7.8.2

## Intuition — a reactive computation, not a game loop

Input changes the remembered intent; a clock moves the character; the view describes the result. The browser renders that result. The computation never reads the clock, changes a DOM node or registers a listener. Time enters as a value.

The original example is Daniel Fudala's Elm-inspired Mario, integrated into RxJS by Matthew Podwysocki. It is not a full platform game. The original JavaScript defines keyboard, frame timing, physics and rendering using Observables.

## Specification — operator migration

| RxJS 4 source | RxJS 7.8.2 port | Reason |
| --- | --- | --- |
| Observable.fromEvent | fromEvent | Source adapter |
| keyDowns.merge(keyUps) | merge(keyboard event sources) | Merge event topology |
| scan(keysBuffer, []) | scan(update, initialModel) | Remember key state in the model |
| shareValue(seed) | startWith(seed) and shareReplay({bufferSize:1,refCount:true}) | Seed and explicit sharing (not a universal drop-in replacement) |
| interval(1000/60).timestamp() | animationFrames().pipe(map(frame => frame.elapsed)) | Browser animation time |
| bufferWithCount(2,1) | pairwise() | Consecutive time samples |
| combineLatest(arrows).sample(deltas) | Tick action uses current Model.keys | Frame clock alone advances physics |
| input.scan(step, mario) | scan(update, initial) | Model–Update–View |
| combineLatest(dimensions) | Resize action updates Model.viewport | Viewport becomes explicit state |
| subscribe(render) | map(toView) then subscribe(render) | Separate computation from effect |

An alternative operator-only migration of the original input policy is `deltas$.pipe(withLatestFrom(arrows$))` with a seeded arrows stream. It emits on each frame, not when the arrows change. Here the same intent is represented inside one reducer: keyboard actions update keys immediately, and only a tick applies physics. Simultaneous notifications are processed in their actual delivery order; no claim of bit-for-bit ordering across versions is made.

## Typed Dataflow Topology (TDT)

| Role | Topology | Value notation |
| --- | --- | --- |
| Sources | 0 → 1 each | () → Action* |
| Frame transformer | 1 → 1 | number* → Action* |
| Static combinator (merge) | N → 1 | (Action*, …) → Action* |
| State transformer (scan) | 1 → 1 | Action* → Model* |
| Distributor (shareReplay) | 1 → N (connected observers) | Model* → Model* per observer |
| View transformer (map) | 1 → 1 | Model* → View* |
| Effect consumer | 1 → 0 | View* → () |

External model workflow: 1 input Action stream → 1 output Model stream. Its internal scan remembers state; it does not feed back DOM mutations.

## Pure domain computation

The original right-to-left composition was compose(jump(keys), gravity(dt), walk(keys), physics(dt)). The actual order is:

1. Integrate the previous velocity into position, clamping y at the ground.
2. Set horizontal velocity and facing from the currently held arrows.
3. Apply gravity when above the ground.
4. Set upward velocity when grounded and up is held.

The port keeps that order and the constants. The time unit is 20 milliseconds, gravity subtracts dt/4 from vy, and jump sets vy to 5. There is deliberately one frame of velocity-to-position delay. Left/right cancel when held together; up/down cancel too. Up is level-triggered, not an edge-triggered single jump. Original horizontal position is unbounded, so the character can leave the viewport.

Example trace with dt = 1, right and up held:

| Frame | x | y | vx | vy | dir |
| --- | ---: | ---: | ---: | ---: | --- |
| Seed | 0 | 0 | 0 | 0 | right |
| 1 | 0 | 0 | 1 | 5 | right |
| 2 | 1 | 5 | 1 | 4.75 | right |

## Explicit policies

- Time source: requestAnimationFrame via RxJS animationFrames, rather than a fixed 60 Hz timer. Refresh rate can vary. pairwise derives elapsed time; startWith(0) seeds the clock; positive gaps are capped at 50 ms to avoid a large step after a suspended tab. This is not a fixed-step simulator.
- State: scan(update, initial) emits only on actual changes, with startWith for the initial view. Pure transitions copy changed state and preserve identity for no-ops.
- Concurrency: merge serializes notification delivery into a single reducer; no async inner work is spawned, so no flattening operator is necessary.
- Sharing: shareReplay({bufferSize:1, refCount:true}) makes the active model a shared execution and seeds late subscribers. On last disconnect before completion, it tears down and resets for a later connection. If the source completes normally, shareReplay retains its last value.
- Cancellation: takeUntil(non-persisted pagehide) and explicit unsubscribe close the terminal connection. HMR invokes explicit close. A persisted pagehide does not permanently stop a back-forward cache session.
- Effects: preventDefault is an input-boundary effect, DOM rendering is a terminal effect, and resize/frame sources own their teardown. CSS walking animation runs while pose=walk; the renderer only updates pose/direction when changed.
- Recovery: blur or hidden-document actions clear pressed keys. Reset restores the initial character and key state, while retaining viewport dimensions.

## Deliberate changes

The clock uses actual browser frames, not the historical timer, so exact wall-clock trajectories need not match. The original stage occupied the whole viewport; this port uses a responsive stage and measures it with ResizeObserver. An original geometric SVG explorer replaces the six GIFs (stand/walk/jump × left/right); it is not a pixel-perfect asset port. There is a reset control, focus-loss recovery and a reduced-motion rule for the decorative walking animation. Physical keyboard only; no level, enemies, scoring, touch controls or collision geometry beyond the ground.

## Verification

The tests check transition order, opposite keys, ground invariant, held jump, immutable key state, resize/reset, invalid time, view projection, virtual frame time and shared connection lifetime. The model can be tested without DOM or real time. Browser input and visual rendering still need a manual smoke test: walk both directions, hold up, press opposite arrows, switch tabs while holding a key, resize, reset and reload.

See the [original source](https://github.com/Reactive-Extensions/RxJS/blob/d875a632a4a863423f3620dc22beb9d3683c2daa/examples/mario/index.js) for historical behavior. This document distinguishes the preserved domain computation from deliberately modernized boundary behavior.
