import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EndGameOptions from '@/app/_components/_sharedcomponents/Preferences/_subComponents/EndGameOptions';
import DraftTable from '@/app/_components/Limited/DraftTable';
import Limited from '@/app/_components/Limited/Limited';
import LimitedDeckBuilder from '@/app/_components/Limited/LimitedDeckBuilder';
import LimitedPlay from '@/app/_components/Limited/LimitedPlay';
import LimitedMatchWaiting from '@/app/_components/Limited/LimitedMatchWaiting';
import { TearMs } from '@/app/_components/Limited/packAnimations';
import SealedOpening from '@/app/_components/Limited/SealedOpening';
import WaitingRoom from '@/app/_components/Limited/WaitingRoom';
import { BotDifficulty, MatchmakingType } from '@/app/_constants/constants';
import { theme } from '@/app/_theme/theme';
import { parseInputAsDeckData } from '@/app/_utils/checkJson';
import {
    aspectPenalty,
    deckProblem,
    DefaultOptions,
    DraftStage,
    EmptyDeck,
    ILimitedCard,
    ILimitedDeckChoice,
    ILimitedEvent,
    ILimitedOpponent,
    ITournamentMatch,
    joinNames,
    LimitedCardType,
    LimitedKind,
    LimitedPresence,
    LimitedPull,
    LimitedRarity,
    loadStoredDeck,
    MatchUps,
    pathAfterGame,
    pollDelayMs,
    storeDeck,
    toDecklistJson,
} from '@/app/_utils/limited';

vi.mock('@/app/_contexts/CardImageLocale.context', () => ({ useCardImageLocale: () => 'en' }));

const router = { push: vi.fn(), replace: vi.fn() };
let query = '';
vi.mock('next/navigation', () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams(query) }));

const me = { user: null, anonymousUserId: 'me', isLoading: false };
vi.mock('@/app/_contexts/User.context', () => ({ useUser: () => me }));
vi.mock('@/app/_contexts/ServerSettings.context', () => ({ useServerSettings: () => ({ gamesEnabled: true, hasLoaded: true }) }));

const game = {
    lobbyState: null as unknown,
    gameState: null as unknown,
    connectedPlayer: 'me',
    isSpectator: false,
    sendMessage: vi.fn(),
    sendLobbyMessage: vi.fn(),
    getOpponent: () => 'ben',
    isAnonymousPlayer: () => true,
};
vi.mock('@/app/_contexts/Game.context', () => ({ useGame: () => game }));

let nextNumber = 1;
const card = (title: string, changes: Partial<ILimitedCard> = {}): ILimitedCard => ({
    id: `HMW_${String(nextNumber++).padStart(3, '0')}`,
    title,
    type: LimitedCardType.Unit,
    aspects: [],
    cost: 2,
    text: '',
    rarity: LimitedRarity.Common,
    ...changes,
});

const osha = card('Osha', { type: LimitedCardType.Leader, aspects: ['cunning', 'heroism'] });
const maul = card('Maul', { type: LimitedCardType.Leader, aspects: ['aggression', 'villainy'] });
const shadowlands = card('Shadowlands', { type: LimitedCardType.Base, aspects: ['aggression'] });
const teebo = card('Teebo', { aspects: ['aggression', 'heroism'], cost: 1 });
const archers = card('Ewok Archers', { aspects: ['heroism'], cost: 3 });
const bossNass = card('Boss Nass', { aspects: ['heroism', 'vigilance'], cost: 4 });

const opponent = (seat: number, changes: Partial<ILimitedOpponent> = {}): ILimitedOpponent => ({
    seat,
    name: `Droid ${seat}`,
    isBot: true,
    isHost: false,
    leaders: [],
    presence: LimitedPresence.Here,
    isPicking: false,
    letsBotPick: false,
    challenge: null,
    won: 0,
    lost: seat === 2 ? 1 : 0,
    drawn: 0,
    ...changes,
});
const opponents = [1, 2, 3, 4, 5, 6, 7].map((seat) => opponent(seat));

/** A table where Ben sits on the player's left */
const withBen = (changes: Partial<ILimitedOpponent> = {}) => [opponent(1, { name: 'Ben', isBot: false, ...changes }), ...opponents.slice(1)];
const sealedEvent: ILimitedEvent = {
    id: 'event-1',
    version: 'v1',
    isStarted: true,
    isHost: true,
    options: DefaultOptions,
    name: 'Ann',
    wins: 0,
    losses: 1,
    letsBotPick: false,
    game: null,
    kind: LimitedKind.Sealed,
    set: 'HMW',
    setName: 'Homeworlds',
    boosters: [1, 2].map((pack) => ({ leader: osha, base: shadowlands, cards: [card(`Common of pack ${pack}`), card(`Rare of pack ${pack}`)], foilIndex: 0 })),
    pool: { leaders: [osha, maul], bases: [shadowlands], cards: [teebo, archers, archers, bossNass] },
    canBuild: true,
    opponents,
};

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const isDisabled = (name: string | RegExp) => (button(name) as HTMLButtonElement).disabled;
const completeDeck = { leader: osha.id, base: shadowlands.id, cards: Array(30).fill(archers.id) };

describe('Sealed and Draft', () => {
    beforeEach(() => localStorage.clear());

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        query = '';
    });

    it('open boosters one at a time, up to the deck: the first at a click, the others by themselves', () => {
        vi.useFakeTimers();
        const onDone = vi.fn();
        withTheme(<SealedOpening event={sealedEvent} onDone={onDone} />);

        expect(screen.queryByRole('button', { name: 'Rare of pack 1' })).toBeNull();
        fireEvent.click(button('Open pack 1 of 2'));
        act(() => vi.advanceTimersByTime(TearMs));
        expect(button('Rare of pack 1')).toBeTruthy();
        fireEvent.click(button('Open next pack'));
        act(() => vi.advanceTimersByTime(TearMs));
        expect(button('Rare of pack 2')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Rare of pack 1' })).toBeNull();
        expect(onDone).not.toHaveBeenCalled();
        fireEvent.click(button('Build my deck'));
        expect(onDone).toHaveBeenCalledOnce();
    });

    it('move cards between the pool and the deck, a copy at a time', () => {
        let latest: ILimitedDeckChoice = EmptyDeck;
        const Builder = () => {
            const [deck, setDeck] = useState<ILimitedDeckChoice>(EmptyDeck);
            latest = deck;
            return <LimitedDeckBuilder event={sealedEvent} deck={deck} isBusy={false} onChange={setDeck} onSuggest={() => {}} />;
        };
        withTheme(<Builder />);
        const pool = within(screen.getByTestId('limited-pool'));

        fireEvent.click(button('Lead with Osha'));
        fireEvent.click(button('Use base Shadowlands'));
        fireEvent.click(pool.getByRole('button', { name: 'Add Ewok Archers' }));
        expect(pool.getByRole('button', { name: 'Add Ewok Archers' })).toBeTruthy();
        fireEvent.click(pool.getByRole('button', { name: 'Add Ewok Archers' }));
        expect(pool.queryByRole('button', { name: 'Add Ewok Archers' })).toBeNull();
        fireEvent.click(button('Take out Ewok Archers'));

        expect(latest).toEqual({ leader: osha.id, base: shadowlands.id, cards: [archers.id] });
        expect(screen.getByTestId('limited-deck-count').textContent).toBe('Your deck: 1 of 30');

        // Boss Nass lacks an aspect, so it is not shown among the cards in the deck's aspects
        fireEvent.click(button('In my aspects'));
        expect(pool.queryByRole('button', { name: 'Add Boss Nass' })).toBeNull();
        expect(pool.getByRole('button', { name: 'Add Teebo' })).toBeTruthy();
    });

    it('charge 2 for each aspect the leader and base lack', () => {
        expect(aspectPenalty(teebo, ['cunning', 'heroism', 'aggression'])).toBe(0);
        expect(aspectPenalty(bossNass, ['cunning', 'heroism', 'aggression'])).toBe(2);
        expect(aspectPenalty(card('Twice', { aspects: ['command', 'command'] }), ['command'])).toBe(2);
    });

    it('take a card once it is chosen, and pass the rest to the right neighbour', () => {
        const onPick = vi.fn();
        const event: ILimitedEvent = {
            ...sealedEvent,
            kind: LimitedKind.Draft,
            canBuild: false,
            draft: { stage: DraftStage.Cards, round: 2, pickNumber: 20, picksThisRound: 2, passesLeft: false, pack: [teebo, bossNass] },
        };
        withTheme(<DraftTable event={event} isPicking={false} onPick={onPick} onLetBotPick={vi.fn()} />);

        expect(screen.getByText('Pack 2 of 3: pick 3')).toBeTruthy();
        expect(screen.getByText('The rest go to Droid 7.')).toBeTruthy();
        fireEvent.click(button('Choose Boss Nass'));
        expect(onPick).not.toHaveBeenCalled();
        fireEvent.click(button('Take Boss Nass'));
        expect(onPick.mock.calls).toEqual([[bossNass.id]]);
    });

    it('tear a round\'s first pack open before its cards are dealt', () => {
        vi.useFakeTimers();
        const event: ILimitedEvent = {
            ...sealedEvent,
            kind: LimitedKind.Draft,
            canBuild: false,
            draft: { stage: DraftStage.Cards, round: 1, pickNumber: 3, picksThisRound: 0, passesLeft: true, pack: [teebo, bossNass] },
        };
        withTheme(<DraftTable event={event} isPicking={false} onPick={vi.fn()} onLetBotPick={vi.fn()} />);
        expect(screen.queryByTestId('draft-pack')).toBeNull();
        act(() => vi.advanceTimersByTime(TearMs));
        expect(within(screen.getByTestId('draft-pack')).getByRole('button', { name: 'Choose Teebo' })).toBeTruthy();
    });

    it('wait for friends to pick, and let a bot pick for one who is away', () => {
        const onLetBotPick = vi.fn();
        const draft = { stage: DraftStage.Cards, round: 1, pickNumber: 5, picksThisRound: 2, passesLeft: true, pack: [] };
        const event: ILimitedEvent = { ...sealedEvent, kind: LimitedKind.Draft, canBuild: false, draft, opponents: withBen({ isPicking: true }) };
        const table = (shown: ILimitedEvent) => <ThemeProvider theme={theme}><DraftTable event={shown} isPicking={false} onPick={vi.fn()} onLetBotPick={onLetBotPick} /></ThemeProvider>;
        const { rerender } = render(table(event));
        expect(screen.getByText('Waiting for Ben to pick.')).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Let a bot pick/ })).toBeNull();

        rerender(table({ ...event, opponents: withBen({ isPicking: true, presence: LimitedPresence.Away }) }));
        fireEvent.click(button('Let a bot pick for Ben'));
        rerender(table({ ...event, letsBotPick: true }));
        fireEvent.click(button('Pick for myself again'));
        expect(onLetBotPick.mock.calls).toEqual([[1, true], [0, false]]);
    });

    it('show who is at a table that waits, whose host starts it with bots in the free seats', () => {
        const onBegin = vi.fn();
        const waiting: ILimitedEvent = { ...sealedEvent, isStarted: false, canBuild: false, opponents: [withBen()[0]] };
        const { rerender } = withTheme(<WaitingRoom event={waiting} isBusy={false} onBegin={onBegin} onOptions={vi.fn()} />);
        const seats = within(screen.getByTestId('limited-seats'));
        expect(seats.getByText('Ann')).toBeTruthy();
        expect(seats.getByText('Ben')).toBeTruthy();
        expect(seats.getAllByText('Free').length).toBe(6);
        fireEvent.click(button('Start with 6 bots'));
        expect(onBegin).toHaveBeenCalledOnce();

        rerender(<ThemeProvider theme={theme}><WaitingRoom event={{ ...waiting, isHost: false, opponents: withBen({ isHost: true }).slice(0, 1) }} isBusy={false} onBegin={onBegin} onOptions={vi.fn()} /></ThemeProvider>);
        expect(screen.queryByRole('button', { name: /Start/ })).toBeNull();
        expect(screen.getByText('Ben starts when everyone is here.')).toBeTruthy();
    });

    it('have the host choose how many play, with bots or without, and how they are matched up', () => {
        const onOptions = vi.fn();
        const waiting: ILimitedEvent = { ...sealedEvent, isStarted: false, canBuild: false, opponents: [] };
        const room = (changes: Partial<ILimitedEvent>) => (
            <ThemeProvider theme={theme}><WaitingRoom event={{ ...waiting, ...changes }} isBusy={false} onBegin={vi.fn()} onOptions={onOptions} /></ThemeProvider>
        );
        const { rerender } = render(room({}));
        fireEvent.click(button('4 players'));
        fireEvent.click(button('No bots'));
        fireEvent.click(button('Swiss'));
        expect(onOptions.mock.calls).toEqual([
            [{ ...DefaultOptions, players: 4 }],
            [{ ...DefaultOptions, bots: false }],
            [{ ...DefaultOptions, matches: MatchUps.Swiss }],
        ]);

        // alone and without bots there is nobody to play
        const amongFriends = { players: 4, bots: false, matches: MatchUps.Bracket };
        rerender(room({ options: amongFriends }));
        expect(isDisabled('Start once a friend is here')).toBe(true);
        const [ben] = withBen();
        const cleo = opponent(2, { name: 'Cleo', isBot: false });
        rerender(room({ options: amongFriends, opponents: [ben, cleo] }));
        expect(isDisabled('Start with 3 players')).toBe(false);
        expect(isDisabled('2 players')).toBe(true);
        expect(within(screen.getByTestId('limited-seats')).getAllByText('Free').length).toBe(1);

        rerender(room({ options: amongFriends, isHost: false, opponents: [ben, cleo] }));
        expect(screen.queryByRole('button', { name: 'Swiss' })).toBeNull();
        expect(screen.getByText(/Up to 4 players and no bots\. Bracket: One game a match/)).toBeTruthy();
    });

    describe('tournament', () => {
        const match = (seats: [number, number | null], changes: Partial<ITournamentMatch> = {}): ITournamentMatch =>
            ({ seats, isDecided: false, winner: null, isPlaying: false, canCall: false, ...changes });
        const won = (seats: [number, number | null], winner: number) => match(seats, { isDecided: true, winner });
        const standing = (seat: number, place: number, points: number) => ({ seat, place, points, wins: points / 3, losses: 1, draws: 0 });
        const calls = { onPlayBot: vi.fn(), onChallenge: vi.fn(), onEndChallenge: vi.fn(), onCallMatch: vi.fn(), onOpenLobby: vi.fn() };
        const fourPlayers = withBen().slice(0, 3);
        const eventWith = (matches: MatchUps, rounds: ITournamentMatch[][], champions: number[] = []): ILimitedEvent => ({
            ...sealedEvent,
            options: { players: 4, bots: true, matches },
            opponents: fourPlayers,
            tournament: { rounds, roundCount: matches === MatchUps.Swiss ? 3 : 2, standings: [standing(1, 1, 3), standing(0, 2, 0)], champions },
        });
        const play = (event: ILimitedEvent) => <ThemeProvider theme={theme}><LimitedPlay event={event} deck={completeDeck} isBusy={false} {...calls} /></ThemeProvider>;
        const status = () => within(screen.getByTestId('limited-tournament')).getByRole('status').textContent;

        it('puts the player\'s match first, and the other games after it, for fun', () => {
            const { rerender } = render(play(eventWith(MatchUps.Swiss, [[match([2, 0]), match([1, 3])]])));
            expect(screen.getByText('Swiss: Round 1 of 3')).toBeTruthy();
            expect(status()).toBe('Your match: Droid 2.');
            fireEvent.click(button('Play your match: Droid 2'));
            expect(calls.onPlayBot).toHaveBeenCalledWith(2, BotDifficulty.Hard);
            expect(screen.queryByRole('button', { name: 'Play again: Droid 2' })).toBeNull();
            expect(button('Play Droid 3')).toBeTruthy();
            expect(screen.getByText('Play a friend, for fun')).toBeTruthy();
            expect(within(screen.getByRole('table', { name: 'Standings' })).getAllByRole('row')[1].textContent).toBe('1Ben31 – 1');

            // a friend is asked, as for any game
            rerender(play(eventWith(MatchUps.Swiss, [[match([0, 1]), match([2, 3])]])));
            fireEvent.click(within(screen.getByTestId('limited-match')).getByRole('button', { name: 'Ask to play Ben' }));
            expect(calls.onChallenge).toHaveBeenCalledWith(fourPlayers[0]);
            expect(screen.queryByTestId('limited-people')).toBeNull();
        });

        it('says how the round went, and whom it waits for', () => {
            const { rerender } = render(play(eventWith(MatchUps.Swiss, [[won([0, 2], 0), match([1, 3])]])));
            expect(status()).toBe('You beat Droid 2. The round is over once Ben has played.');
            rerender(play(eventWith(MatchUps.Swiss, [[match([0, 2], { isDecided: true }), match([1, 3])]])));
            expect(status()).toMatch(/^You drew with Droid 2\./);
            rerender(play(eventWith(MatchUps.Swiss, [[won([0, null], 0), match([1, 3])]])));
            expect(status()).toMatch(/^You have no opponent this round/);
            rerender(play(eventWith(MatchUps.Bracket, [[won([0, 2], 2), won([1, 3], 1)], [match([2, 1])]])));
            expect(status()).toBe('You are out of the bracket. The round is over once Ben has played.');
        });

        it('shows a bracket up to its final, and who has won it', () => {
            const { rerender } = render(play(eventWith(MatchUps.Bracket, [[match([0, 2]), match([1, 3])]])));
            expect(screen.getByText('Bracket: Semi-finals')).toBeTruthy();
            expect(screen.getByText('Final')).toBeTruthy();
            expect(screen.getAllByTestId('tournament-match').length).toBe(3);
            expect(screen.queryByRole('table')).toBeNull();

            const semiFinals = [won([0, 2], 0), won([1, 3], 1)];
            rerender(play(eventWith(MatchUps.Bracket, [semiFinals, [won([0, 1], 0)]], [0])));
            expect(status()).toBe('You have won the bracket!');
            rerender(play(eventWith(MatchUps.Bracket, [semiFinals, [won([0, 1], 1)]], [1])));
            expect(status()).toBe('Ben has won the bracket.');
            rerender(play(eventWith(MatchUps.Swiss, [[won([0, 1], 0)]], [1, 0])));
            expect(status()).toBe('You share first place with Ben!');
        });

        it('lets a player go on without someone who has been gone for long', () => {
            const { rerender } = render(play(eventWith(MatchUps.Swiss, [[match([1, 0], { canCall: true }), match([2, 3])]])));
            expect(screen.getByText('Ben has been away for a while.')).toBeTruthy();
            fireEvent.click(button('Take the win'));
            rerender(play(eventWith(MatchUps.Swiss, [[won([0, 2], 0), match([3, 1], { canCall: true })]])));
            expect(screen.getByText('Nobody has come to play Droid 3 against Ben for a while.')).toBeTruthy();
            fireEvent.click(button('Go on without it'));
            expect(calls.onCallMatch.mock.calls).toEqual([[1], [3]]);
        });
    });

    it('say which special cards a pack had in it', () => {
        localStorage.clear();
        const [first] = sealedEvent.boosters!;
        const lucky = { ...first, leader: { ...osha, pull: LimitedPull.Showcase }, cards: [first.cards[0], { ...first.cards[1], pull: LimitedPull.Prestige }] };
        withTheme(<SealedOpening event={{ ...sealedEvent, boosters: [lucky] }} onDone={vi.fn()} />);
        vi.useFakeTimers();
        try {
            fireEvent.click(screen.getByTestId('booster-pack'));
            act(() => vi.advanceTimersByTime(5000));
            expect(screen.getByText(`You found a Showcase ${osha.title} and a Prestige Rare of pack 1! All of it goes into your pool.`)).toBeTruthy();
        } finally {
            vi.useRealTimers();
        }
    });

    it('show a special pull in its own art, and put that copy in the deck first', () => {
        const special = { ...archers, pull: LimitedPull.Prestige, art: { root: '/card-art/v1', id: '123' } };
        const event = { ...sealedEvent, pool: { ...sealedEvent.pool, cards: [special, teebo, archers] } };
        const pictureOf = (testId: string, name: string) => within(screen.getByTestId(testId)).getByRole('button', { name }).querySelector('img')?.src;
        withTheme(<LimitedDeckBuilder event={event} deck={{ ...EmptyDeck, cards: [archers.id] }} isBusy={false} onChange={vi.fn()} onSuggest={vi.fn()} />);
        expect(pictureOf('limited-deck', 'Take out Ewok Archers')).toMatch(/\/card-art\/v1\/standard\/123\.webp$/);
        expect(screen.getByText('Prestige')).toBeTruthy();
        expect(pictureOf('limited-pool', 'Add Ewok Archers')).not.toMatch(/card-art/);
    });

    it('play a bot of the difficulty chosen, or ask a friend, once the deck is complete', () => {
        const calls = { onPlayBot: vi.fn(), onChallenge: vi.fn(), onEndChallenge: vi.fn(), onCallMatch: vi.fn(), onOpenLobby: vi.fn() };
        const event = { ...sealedEvent, opponents: withBen() };
        const { rerender } = withTheme(<LimitedPlay event={event} deck={{ ...completeDeck, cards: completeDeck.cards.slice(1) }} isBusy={false} {...calls} />);
        expect(screen.getByTestId('limited-problem').textContent).toBe('Your deck is not ready. Add 1 more card.');
        expect(isDisabled('Play Droid 3')).toBe(true);
        expect(isDisabled('Ask to play Ben')).toBe(true);

        rerender(<ThemeProvider theme={theme}><LimitedPlay event={event} deck={completeDeck} isBusy={false} {...calls} /></ThemeProvider>);
        fireEvent.click(button('Play Droid 3'));
        fireEvent.click(button('Easy'));
        fireEvent.click(button('Play again: Droid 2'));
        expect(calls.onPlayBot.mock.calls).toEqual([[3, BotDifficulty.Hard], [2, BotDifficulty.Easy]]);
        fireEvent.click(button('Ask to play Ben'));
        expect(calls.onChallenge).toHaveBeenCalledWith(event.opponents[0]);
        fireEvent.click(button('Open a lobby'));
        expect(calls.onOpenLobby).toHaveBeenCalledOnce();
    });

    it('go back to the deck after a game, whose rematch has the same decks', () => {
        game.lobbyState = { gameFormat: 'limited', isPrivate: true, isLimitedMatch: true, users: [] };
        game.gameState = { players: {}, winners: ['Ben'] };
        withTheme(<EndGameOptions handleOpenBugReport={vi.fn()} handleOpenPersonReport={vi.fn()} gameType={MatchmakingType.PrivateLobby} />);
        expect(button('Reset Game/Quick Rematch')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Regular Rematch' })).toBeNull();
        expect(screen.queryByRole('button', { name: /Best of 3/ })).toBeNull();
        fireEvent.click(button('Back to my deck'));
        expect(game.sendMessage).toHaveBeenCalledWith('manualDisconnect');
        expect(router.push).toHaveBeenCalledWith('/limited');

        expect(pathAfterGame({ gameFormat: 'limited', isPrivate: true })).toBe('/limited');
        expect(pathAfterGame({ gameFormat: 'twinSuns', isPrivate: true })).toBe('/');
        expect(pathAfterGame(null)).toBe('/');
    });

    it('wait for the friend before the game, or say that they did not come', () => {
        const users = [{ id: 'me', username: 'Ann' }, { id: 'ben', username: 'Ben' }];
        game.lobbyState = { isLimitedMatch: true, gameOngoing: false, users };
        const { rerender } = withTheme(<LimitedMatchWaiting />);
        expect(screen.getByText('Waiting for Ben')).toBeTruthy();
        game.lobbyState = { isLimitedMatch: true, gameOngoing: false, users: users.slice(0, 1) };
        rerender(<ThemeProvider theme={theme}><LimitedMatchWaiting /></ThemeProvider>);
        expect(screen.getByText('Your friend did not come')).toBeTruthy();
    });

    describe('page', () => {
        /** Answers each route with what it is given for it, and keeps what it was asked */
        const serve = (answers: Record<string, unknown>) => {
            const asked: [string, Record<string, unknown>][] = [];
            vi.stubGlobal('fetch', vi.fn(async (url: string, { body }: { body: string }) => {
                const route = url.split('/api/limited/')[1];
                asked.push([route, JSON.parse(body)]);
                const answer = answers[route] as { status?: number };
                return { ok: !answer.status, status: answer.status ?? 200, json: async () => answer };
            }));
            return asked;
        };
        const sets = [{ id: 'hmw', name: 'Homeworlds' }];

        it('starts a table for friends or bots', async () => {
            const waiting = { ...sealedEvent, isStarted: false, canBuild: false, opponents: [] };
            const asked = serve({ state: { sets, event: null }, start: { event: waiting } });
            withTheme(<Limited />);
            fireEvent.click(await screen.findByRole('button', { name: 'Draft with friends' }));
            expect(await screen.findByRole('button', { name: 'Start with 7 bots' })).toBeTruthy();
            expect(asked[1]).toMatchObject(['start', { kind: 'draft', set: 'hmw', withFriends: true, options: DefaultOptions }]);
        });

        it('sits down at the table of an invitation, and says why if that cannot be', async () => {
            query = 'table=event-1';
            const asked = serve({ state: { sets, event: null }, join: { status: 400, message: 'This table is full.' } });
            withTheme(<Limited />);
            expect(await screen.findByText('This table is full.')).toBeTruthy();
            expect(asked.filter(([route]) => route === 'join')).toMatchObject([['join', { tableId: 'event-1' }]]);
            expect(router.replace).toHaveBeenCalledWith('/limited');
        });

        it('asks before an invitation costs the player the table they are at', async () => {
            query = 'table=event-2';
            const asked = serve({ state: { sets, event: sealedEvent }, join: { event: { ...sealedEvent, id: 'event-2' } } });
            withTheme(<Limited />);
            fireEvent.click(await screen.findByRole('button', { name: 'Join them' }));
            await waitFor(() => expect(asked.some(([route]) => route === 'join')).toBe(true));
        });

        it('goes to a new game by itself, and accepts a friend\'s challenge with the deck', async () => {
            storeDeck('event-1', completeDeck, true);
            const asked = serve({
                state: { sets, event: { ...sealedEvent, opponents: withBen({ challenge: 'received' }) } },
                challenge: { event: { ...sealedEvent, opponents: withBen(), game: { opponent: 'Ben', isNew: true } } },
            });
            withTheme(<Limited />);
            expect(await screen.findByText('Ben wants to play you')).toBeTruthy();
            expect(screen.getByTestId('limited-record').textContent).toBe('Your record: 0 wins, 1 loss');
            fireEvent.click(button('Play Ben'));
            await waitFor(() => expect(router.push).toHaveBeenCalledWith('/lobby'));
            expect(asked[1]).toMatchObject(['challenge', { eventId: 'event-1', seat: 1, deck: completeDeck }]);
        });

        it('shows what others do as it asks again, and keeps the deck', async () => {
            vi.useFakeTimers({ shouldAdvanceTime: true });
            storeDeck('event-1', completeDeck, true);
            const answers: Record<string, unknown> = { state: { sets, event: { ...sealedEvent, opponents: withBen() } } };
            const asked = serve(answers);
            withTheme(<Limited />);
            await screen.findByRole('button', { name: 'My deck (30 of 30)' });
            answers.state = { sets, event: { ...sealedEvent, version: 'v2', opponents: withBen({ challenge: 'received' }) } };
            await act(() => vi.advanceTimersByTimeAsync(2000));
            expect(screen.getByText('Ben wants to play you')).toBeTruthy();
            expect(asked[1]).toMatchObject(['state', { version: 'v1' }]);
            expect(isDisabled('Play Ben')).toBe(false);
        });
    });

    it('ask the server more often while friends pick than with only bots', () => {
        const draft = { stage: DraftStage.Cards, round: 1, pickNumber: 5, picksThisRound: 2, passesLeft: true, pack: [] };
        expect(pollDelayMs(sealedEvent)).toBe(10_000);
        expect(pollDelayMs({ ...sealedEvent, game: { opponent: 'Droid 1', isNew: false } })).toBe(2000);
        expect(pollDelayMs({ ...sealedEvent, opponents: withBen() })).toBe(2000);
        expect(pollDelayMs({ ...sealedEvent, opponents: withBen(), canBuild: false, draft })).toBe(1000);
        expect([['Ann'], ['Ann', 'Ben'], ['Ann', 'Ben', 'Cleo']].map(joinNames)).toEqual(['Ann', 'Ann and Ben', 'Ann, Ben and Cleo']);
    });

    it('say what a deck still needs', () => {
        expect(deckProblem(EmptyDeck)).toBe('Choose a leader.');
        expect(deckProblem({ ...EmptyDeck, leader: osha.id })).toBe('Choose a base.');
        expect(deckProblem({ leader: osha.id, base: shadowlands.id, cards: Array(28).fill(teebo.id) })).toBe('Add 2 more cards.');
        expect(deckProblem({ leader: osha.id, base: shadowlands.id, cards: Array(31).fill(teebo.id) })).toBeNull();
    });

    it('copy a deck as SWUDB\'s JSON, with the rest of the pool in its sideboard', () => {
        const copied = toDecklistJson(sealedEvent, { leader: osha.id, base: shadowlands.id, cards: [archers.id, teebo.id] });
        expect(parseInputAsDeckData(copied).type).toBe('json');
        const decklist = JSON.parse(copied);
        expect(decklist).toEqual({
            metadata: { name: 'Homeworlds Sealed', author: 'Limited' },
            leader: { id: osha.id, count: 1 },
            base: { id: shadowlands.id, count: 1 },
            deck: [{ id: archers.id, count: 1 }, { id: teebo.id, count: 1 }],
            sideboard: [{ id: archers.id, count: 1 }, { id: bossNass.id, count: 1 }],
        });
    });

    it('keep the deck being built in the browser, for its own event only', () => {
        const deck = { leader: osha.id, base: null, cards: [teebo.id] };
        storeDeck('event-1', deck, true);
        expect(loadStoredDeck('event-1')).toEqual({ deck, opened: true });
        expect(loadStoredDeck('event-2')).toEqual({ deck: EmptyDeck, opened: false });
    });
});
