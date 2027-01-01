# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

The web client for **Karabast**, a Star Wars: Unlimited game engine. It is a Next.js 14 App Router
frontend that is nearly useless on its own: essentially all game logic, matchmaking, user records and
deck storage live in the separate [forceteki](https://github.com/SWU-Karabast/forceteki) backend, which
this client talks to over a socket.io websocket plus a REST API. `NEXT_PUBLIC_ROOT_URL` (default
`http://localhost:9500`, see `.env.development`) points at that server.

## Commands

```bash
npm run dev          # dev server on :3000
npm run lint         # tsc --noemit && next lint   <- what CI runs; run this before finishing
npm run lint:fix     # same, with --fix
npm run build        # next build (does NOT lint: eslint.ignoreDuringBuilds is true in next.config.mjs)
npm run storybook    # component workbench on :6006
npm run test:run     # vitest, once (`npm test` watches); see "Tests" below
npm run states -- --ref pr/<number>   # test against a backend PR's game states instead of backend main
docker compose up    # Adobe S3Mock on :9090, only needed for local cosmetics upload work
```

Node 22.x. Verification is `npm run lint`, `npm run build`, `npm run test:run`, and manual play against a
local backend. CI (`.github/workflows/pullrequest.yml`) runs lint and build; `.github/workflows/tests.yml`
runs the tests.

## Architecture

### Provider stack and the websocket boundary

`src/app/layout.tsx` → `ClientLayout.tsx` decides the shape of the tree by pathname:

- `/GameBoard`, `/lobby`, `/quickGame` get `ClientProviders` **+ `GameProvider`** and **no navbar**.
- Everything else gets `ClientProviders` + navbar, and therefore has no socket.

`ClientProviders` is `dynamic(..., { ssr: false })`, so effectively the whole app is client-rendered;
nearly every component carries `'use client'`. Nesting order (outermost first): `SessionProvider` →
`ServerSettings` → `User` → `CardImageLocale` → `TimerVisibility` → `Popup` → `OngoingEffectHighlight` →
`Cosmetics` → `Theme`.

### Game.context.tsx is the hub

`src/app/_contexts/Game.context.tsx` owns the single socket.io connection (`path: '/ws'`) and is the only
place server state enters the app. It re-creates the socket whenever user/session identity changes.
Everything on a game page reads `useGame()`.

It is two layers. `GameProvider` is the connection: the socket, the session, sounds, and turning incoming
prompt states into popups. It renders `GameStateProvider`, which builds what `useGame()` returns from a game
state (`connectedPlayer`, `getOpponent`, `getConnectedPlayerPrompt`, the distribution prompt, …) and has no
socket. Tests render `GameStateProvider` directly. Keep socket and session code out of it.

Three outbound channels:

- `sendGameMessage([command, ...args])` → `socket.emit('game', ...)` — in-game actions. Commands are
  usually not hardcoded; the server sends `promptState.buttons` with `{ command, arg, uuid }` and the UI
  echoes them back.
- `sendLobbyMessage([command, ...args])` → `socket.emit('lobby', ...)` — `setReadyStatus`, `updateDeck`,
  `startGameAsync`, `rematch`, `sendChatMessage`, `submitReport`, `updateSetting`, …
- `sendMessage(event, args)` — raw emit.

Inbound: `gamestate`, `lobbystate`, `queueHeartbeat`, `retransmitResponse`, `bugReportResult`,
`playerReportResult`, `statsSubmitNotification`, `requestScreenResolution`, `connection_error`,
`matchmakingFailed`.

`gameState` / `lobbyState` are intentionally typed `any` (the file disables `no-explicit-any`) — they are
whatever the backend sends. Chat is delta-encoded: `useGameMessages` detects gaps and asks for a
`retransmitGameMessages` range.

### Popups are driven by game state, not by clicks

`Popup.context.tsx` holds a stack of discriminated-union `PopupData`. `Game.context`'s
`handleGameStatePopups` translates the connected player's `promptState` into popups on every gamestate,
and `prunePromptStatePopups(promptUuid)` drops stale server-sourced popups while leaving
`PopupSource.User` ones alone. Add a popup kind by extending the union in `Popup.types.ts` and adding a
variant component under `Popup/PopupVariant/`.

### Deck providers

`src/app/_utils/deckProviders/` imports decklists from ~16 third-party deckbuilder sites. Each is a
`DeckProviderBase` subclass declaring host match, API URL, tag color, and error overrides; the base class
handles fetching and error mapping. **Adding a provider = one subclass + one entry in
`core/registry.ts`** — `determineDeckSource`, `supportedDeckHosts`, the public supported-sites list, and
DeckPage tag styling all derive from that array. Order matters (first `matches` wins). Errors are always
`DeckFetchError` with a `reason` callers switch on.

In dev, `src/app/api/deck-proxy/route.ts` forwards these requests server-side because provider CORS
allowlists only accept `https://karabast.net`. It deliberately re-checks CORS as prod would, so a
genuinely broken provider still fails locally.

### Deck builder

`/DeckBuilder` (`_components/DeckBuilder/`) builds Twin Suns decks as from real binders: pull cards to a table, sort them
into piles, cut down to a deck. Its parts:

- **Cards** come from the backend's `GET /api/deck-builder/cards` (`cardLibrary.ts`), with each card's printings, arts and
  deckbuilding rules. Deck size and copy limits are the server's; don't hardcode them here.
- **The search box** takes SWUDB's search syntax (https://swudb.com/syntax), read by `parseCardQuery` (`cardQuery.ts`). Aim for
  the same cards SWUDB finds: compare the counts when changing it. Differences on purpose: plain words look at the whole card
  rather than its name (`name:` is ours), parentheses may be nested, `hp<power` never compares a Pilot's unit HP with its
  bonus, and a card that only gives a keyword to others isn't found by `kw:`. A word that can't be used is left out with a
  notice. Keep `SearchHelp.tsx` up to date with it.
- **The deck being built** is an `IDeckDraft` (`_utils/deckBuilder/deckDraft.ts`): leaders, base, piles with a place on the
  table, the cut cards, the drawer (cards kept beside the deck), highlights and chosen arts. Every change is a pure function
  from draft to draft, and goes through `useDraftHistory`, which gives undo. Cuts, drawer, highlights and arts are only in
  the builder: the decklist that is played or copied has none of them.
- **Saving** is `useDraftSaving`: each change goes to localStorage at once (`draftStorage.ts`), with the decklist and whether
  it is ready, so that lists and the lobby need no card library. With a profile open it is uploaded a moment later.
- **Profiles** (`_utils/profiles/`, `_components/Profile/`) are the self-hosted server's: a name and a picture lock, only for
  decks. `deckSync.ts` keeps this browser's decks and the profile's the same. It compares the version each copy came from,
  and keeps both when a deck was changed on two devices. Delete a deck with its `deleteDeck`, not `draftStorage`'s
  `deleteDraft`, or it comes back with the next sync.
- **Places on the table** are in units of a card's size at 100% zoom (`tableLayout.ts`), so the size slider moves nothing.
- **Dragging** is `useCardDrag`, on pointer events: a mouse drags after 5 px, a finger after a short hold, and a quick swipe
  still scrolls or turns the page. Dragging the bare mat, or the wheel button anywhere, moves the table; Shift selects.
  Keep a tap, hold or menu way to do anything a drag does.
- **Play** chooses the deck in the lobby forms' saved deck list, where every finished deck is (`playableDecks.ts`).

The self-hosted home page (`_components/SelfHostedHome/`) shows the same decks. Its news is `_constants/whatsNew.ts`: add an
entry there with anything players will notice.

### Card images

All card art is on S3 under `cards/{SET}/{locale}/{format}/{size}/`. Build URLs with
`s3CardImageURL()` / `s3ImageURL()` from `_utils/s3Utils.ts` — never hand-assemble one. Bump
`CARD_IMAGE_CACHE_VERSION` in `_constants/constants.ts` to bust browser caches. `images-scripts/process_cards.py`
is the Python pipeline that produces and uploads them (see its README).

### Auth and roles

NextAuth (Google + Discord) with a custom JWT encode/decode in `_utils/auth.ts`, so the same token can be
handed to the backend as `auth: { token }` on the socket. Anonymous play is first-class: `User.context`
mints a uuid into `localStorage.anonymousUserId` when there is no session, and deck storage forks on this
(`ServerAndLocalStorageUtils.ts`: server for logged-in users, localStorage for anonymous). Admin API routes
wrap handlers in `withAdminAuth(role, handler)`, which delegates the role check to the backend and is a
no-op in development.

### Server settings / maintenance

`ServerSettings.context` polls the backend every 20s. `gamesEnabled` defaults to **false**, so an
unreachable backend reads as maintenance; gate maintenance UI on `hasLoaded` too, or every page load
flashes it. The client-side gate is presentation only — the server 503s anyway.

### Tests

The tests render the board from the game states forceteki really sends. forceteki captures and commits them
in its `test/stateCaptures/`; this repo does not keep a copy. `npm run states` downloads them into this repo's
`test/stateCaptures/` (gitignored), and the first test run does that on its own, from backend main.
`manifest.json` there says which backend ref and commit they came from and when they were downloaded, and
every test run prints it.

Everything for testing lives in the root `test/` directory, never beside the code under `src/`. Helpers and setup
are in `test/helpers/`; import app code with the `@/` alias. Board tests are split the way the backend splits its
captured states, one file per capture, named after it:

- **Render** tests (`test/gameboard/render/<Name>.<participant>.test.tsx`) check one board is drawn correctly,
  from the capture `render/<name>.<participant>.json`, e.g. `Board.player1.test.tsx` and `Board.spectator.test.tsx`.
- **Control** tests (`test/gameboard/controls/<Name>.test.tsx`) walk a chain from `controls/<name>.json`: a series
  of states for one participant, each step's `send` being the messages they sent to reach the next, exactly as
  `sendGameMessage` emits them. `Attack.test.tsx` checks each click sends the recorded message.
- `test/helpers/gameState.tsx` has the helpers: `loadRenderCapture`, `loadControlChain`, and `renderGameState`,
  which renders a component as a participant sees a state, records what it sends (`sent`), and delivers the next
  state (`receive`). `findCard` / `clickCard` find a card in play by its uuid (`data-card-uuid`), and `unitsInPlay`
  lists the units a state has in both arenas. Nothing is mocked: it renders the real `GameStateProvider` and the
  other providers the board needs, so it is the one place to update when a context moves to a store.
- `npm run states -- --ref main|<branch>|pr/<number>` picks which backend states to test against. A `pr/<number>`
  ref is GitHub's merge of that backend PR into current main. `--local [path]` copies a forceteki working tree
  (default `../forceteki`) to try changes before pushing.
- **Paired PRs:** a client PR that needs a backend PR's states makes the first line of its description
  `Backend PR: https://github.com/SWU-Karabast/forceteki/pull/<number>`, and the `test` check runs against
  that PR's states (editing the description re-runs it). It must be the first line and a link: the check fails on a
  `Backend PR:` line anywhere else or one without the link, rather than quietly testing against main. The merge queue
  tests against backend main, so merge the backend PR first. A PR that links nothing is tested against backend main.
- A game state a test needs that the backend does not capture yet belongs in the backend PR (see forceteki's
  CLAUDE.md, "Captured states"); never hand-write a game state here.

## Conventions

- **Directory naming**: `_`-prefixed dirs under `src/app` (`_components`, `_contexts`, `_hooks`,
  `_utils`, `_services`, `_constants`, `_theme`, `_validators`) are App Router private folders — not routes.
  Shared UI goes in `_components/_sharedcomponents/`, feature UI in `_components/<Feature>/_subcomponents/`.
- **Path alias**: `@/*` → `./src/*`.
- **Styling**: MUI v7 with Emotion. The house pattern is a local `const styles = { ... }` object under a
  `// ----------------Styles----------------//` comment, spread into `sx`. No CSS modules, no Tailwind.
  The theme (`_theme/theme.ts`) is dark-only and adds custom device breakpoints (`iphoneSE`, `ipadMini`,
  `desktopHD`, `xxl`, …) and custom typography variants — extend it rather than hardcoding sizes.
- **Types**: interfaces are `I`-prefixed (`IGameContextType`, `IDeckData`, `IBoardProps`). Component prop
  types live in a sibling `*Types.ts` / `*.types.ts` file.
- **Lint style is enforced, not advisory** (`@stylistic`): 4-space indent, single quotes, no padded blocks,
  `{ spaced: true }` object curlies, blank line before block comments. `npm run lint` gates PRs.
- **SVGs** import as React components via SVGR (`src/assets/**`), with `fill` rewritten to `currentColor`.
- **Debug flags** are env-driven and read through `_utils/debug.ts` (`debugBorder()`, breakpoint overlay,
  hand-scaling info) — see `.env.local.example`.
- **Storybook** stories live in `src/stories/` as `ComponentName.stories.tsx`.
