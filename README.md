# RxJS Mario — 7.8.2

**A historical RxJS 4 example, modernized as a functional reactive computation model.**

Created by Hans Schenker with the help of OpenAI GPT-6.2 (ChatGPT).

This is a port of the [RxJS 4 Mario example](https://github.com/Reactive-Extensions/RxJS/tree/master/examples/mario), originally written by [Daniel Fudala](https://github.com/fudini/fudini.github.io/blob/master/rx/mario.html), itself inspired by Elm's Mario.elm. Matthew Podwysocki integrated and refined the example in the historical repository.

This is a movement/animation demonstration (not a full Super Mario game). The purpose is to show how **the reactive computation survives a change in RxJS generation**. The code preserves the original physics composition and directional controls while making the workflow's time, sharing, connection and effects explicit.

## Run

Requires Node.js 22.12 or newer, npm and a modern desktop browser.

```sh
npm install
npm run dev
```

Open the URL Vite prints. Use left/right to walk and up to jump. Holding up triggers another jump on landing; pressing down simultaneously cancels the jump intent. Reset brings the character back to the starting position. Focus the browser window to play.

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

RxJS is pinned to **7.8.2**. Vite, TypeScript and Vitest use compatible version ranges. The build uses relative asset URLs, suitable for static hosting including a GitHub Pages project path. A CI workflow is included; no Pages deployment is configured.

## 1 — Purpose

A character walks and jumps in response to keyboard input and elapsed time. The environment supplies time and viewport dimensions. The model describes the current truth. The view is a pure projection of that truth. The rendering effect acts on the environment.

## 2 — Architecture

```mermaid
flowchart LR
  K["Keyboard / focus"] -->|"Action"| M["merge"]
  R["ResizeObserver"] -->|"Action"| M
  B["Reset button"] -->|"Action"| M
  F["animationFrames"] -->|"elapsed ms"| T["pairwise / map"]
  T -->|"Tick(dt)"| M
  M -->|"Action*"| S["scan(update, initial)"]
  S -->|"Model*"| H["shareReplay(1), refCount"]
  H -->|"Model*"| V["map(toView)"]
  V -->|"View*"| E["Rendering effect"]
  C["pagehide / explicit close"] -.-> E
```

## 3 — Vocabulary, 4 — Grammar

| Responsibility | RxJS vocabulary |
| --- | --- |
| Source adapters | fromEvent, animationFrames, Observable with teardown |
| Time | startWith, pairwise, filter, map |
| Composition | merge |
| State | scan, startWith, distinctUntilChanged |
| Distribution | shareReplay with refCount |
| View | map |
| Lifecycle | takeUntil, unsubscribe |
| Consumption | subscribe / rendering effect |

## 5 — Composition

```ts
const actions$ = createActions(stage, reset);
const model$ = createGameModel(actions$, initialModel(measure(stage)));
const view$ = model$.pipe(map(toView));

const connection = view$.pipe(takeUntil(close$)).subscribe({
  next: createRenderer(runner, status),
  error: reportError,
});
```

This illustrative extract names the error handler; the actual entry point defines it inline.

The domain computation lives in pure TypeScript functions. The RxJS machine moves typed actions, model values and view values. The reducer combines the latest keyboard state with each frame action; keyboard and resize events never advance physics themselves.

## 6 — Execution

There is one terminal subscription. It connects the workflow, emits the initial model, registers input listeners and starts animation frames. Model state is shared with replay of one value. The last disconnect stops frames, removes listeners and disconnects the ResizeObserver. No global Subject, framework, class-based application code or imperative animation loop.

See [migration and architectural notes](docs/migration.md) for the detailed mapping and behavioral differences, and [CONTRIBUTORS.md](CONTRIBUTORS.md) for credits.

## Project map

| File | Responsibility |
| --- | --- |
| [src/model.ts](src/model.ts) | Model, Action, original physics, pure reducer |
| [src/sources.ts](src/sources.ts) | Environment-to-RxJS adapters |
| [src/workflow.ts](src/workflow.ts) | Clock transformation and shared model |
| [src/view.ts](src/view.ts) | Pure view projection and rendering effect |
| [src/main.ts](src/main.ts) | Composition, connection and cancellation |
| [tests/model.test.ts](tests/model.test.ts) | Domain behavior and invariants |
| [tests/workflow.test.ts](tests/workflow.test.ts) | Virtual time, sharing, replay, teardown |

## Provenance

Original source: [index.js](https://github.com/Reactive-Extensions/RxJS/blob/d875a632a4a863423f3620dc22beb9d3683c2daa/examples/mario/index.js), blob 619132d261acb8c16287d0a3bba21ae7cca541f1. See [NOTICE](NOTICE) and [LICENSE](LICENSE). New geometric artwork replaces the historical GIFs to avoid assuming rights to game sprites. This educational project is not affiliated with Nintendo.
