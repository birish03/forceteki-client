import type { IUser } from '@/app/_contexts/UserTypes';
import type { ICardArt } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { BotDifficulty, SwuGameFormat } from '@/app/_constants/constants';
import { getUserPayload } from '@/app/_utils/ServerAndLocalStorageUtils';

/** Sealed and Draft, as the server runs them (forceteki's `server/limited/`): a table of people and bots */
export enum LimitedKind {
    Sealed = 'sealed',
    Draft = 'draft',
}

export enum LimitedCardType {
    Leader = 'leader',
    Base = 'base',
    Unit = 'unit',
    Event = 'event',
    Upgrade = 'upgrade',
}

export enum LimitedRarity {
    Common = 'C',
    Uncommon = 'U',
    Rare = 'R',
    Legendary = 'L',
    Special = 'S',
}

/** The special printings a pack may hold: a leader's Showcase, or another card's Prestige */
export enum LimitedPull {
    Showcase = 'showcase',
    Prestige = 'prestige',
}

/** How the players at a table are matched up */
export enum MatchUps {
    Free = 'free',
    Swiss = 'swiss',
    Bracket = 'bracket',
}

export const MostPlayers = 8;
export const FewestPlayers = 2;

/** What the host chooses for the table */
export interface ILimitedOptions {
    players: number;

    /** Whether bots take the seats that are empty when the event starts */
    bots: boolean;
    matches: MatchUps;
}

export const DefaultOptions: ILimitedOptions = { players: MostPlayers, bots: true, matches: MatchUps.Free };

export interface ILimitedCard {
    id: string;
    title: string;
    subtitle?: string;
    type: LimitedCardType;
    aspects: string[];
    cost: number;
    power?: number;
    hp?: number;
    text: string;
    rarity: LimitedRarity;

    /** The art this copy shows, unless that is the standard one */
    art?: ICardArt;

    /** The special printing it was opened in */
    pull?: LimitedPull;
}

export interface IBooster {
    leader: ILimitedCard;
    base: ILimitedCard;
    cards: ILimitedCard[];
    foilIndex: number;
}

export interface ILimitedPool {
    leaders: ILimitedCard[];
    bases: ILimitedCard[];
    cards: ILimitedCard[];
}

export enum DraftStage {
    Leaders = 'leaders',
    Cards = 'cards',
    Done = 'done',
}

export interface IDraftState {
    stage: DraftStage;
    round: number;
    pickNumber: number;
    picksThisRound: number;
    passesLeft: boolean;
    pack: ILimitedCard[];
}

export enum LimitedPresence {
    Here = 'here',

    /** Their browser has not asked for the table for a while */
    Away = 'away',
    Playing = 'playing',
}

/** Someone else at the table: a person or a bot */
export interface ILimitedOpponent {

    /** Counted from this player's left */
    seat: number;
    name: string;
    isBot: boolean;
    isHost: boolean;
    leaders: ILimitedCard[];
    presence: LimitedPresence;

    /** Whether the draft waits for them */
    isPicking: boolean;
    letsBotPick: boolean;
    challenge: 'sent' | 'received' | null;

    /** This player's games against them */
    won: number;
    lost: number;
    drawn: number;
}

/** A game this player is in and has not finished */
export interface ILimitedGame {

    /** Null while nobody else is there */
    opponent: string | null;

    /** Whether they have yet to come to it */
    isNew: boolean;
}

/** One game of a tournament. Players are their seats, counted from this player's own, 0 */
export interface ITournamentMatch {

    /** The second is null for a bye */
    seats: [number, number | null];
    isDecided: boolean;

    /** Null until it is decided, and for a draw */
    winner: number | null;
    isPlaying: boolean;

    /** Whether this player may have it decided without a game, as someone in it has been gone for long */
    canCall: boolean;
}

export interface IStanding {
    seat: number;
    place: number;
    points: number;
    wins: number;
    losses: number;
    draws: number;
}

export interface ITournament {
    rounds: ITournamentMatch[][];
    roundCount: number;

    /** Best first */
    standings: IStanding[];

    /** Who has won: nobody until it is over, and more than one for a shared first place */
    champions: number[];
}

export interface ILimitedEvent {

    /** Also what a friend joins the table by */
    id: string;
    version: string;
    kind: LimitedKind;
    set: string;
    setName: string;

    /** Whether the packs are open; before that, the table waits for friends */
    isStarted: boolean;
    isHost: boolean;
    options: ILimitedOptions;
    name: string;
    wins: number;
    losses: number;
    letsBotPick: boolean;
    game: ILimitedGame | null;
    boosters?: IBooster[];
    draft?: IDraftState;
    pool: ILimitedPool;
    canBuild: boolean;
    opponents: ILimitedOpponent[];

    /** The Swiss rounds or the bracket, if the host wanted them, once there are decks to play them with */
    tournament?: ITournament;
}

export interface ILimitedSet {
    id: string;
    name: string;
}

/** A deck being built: set codes, one for each copy */
export interface ILimitedDeckChoice {
    leader: string | null;
    base: string | null;
    cards: string[];
}

export const LimitedDeckSize = 30;
export const EmptyDeck: ILimitedDeckChoice = { leader: null, base: null, cards: [] };

/** What a player types in the lobby for each deck, and what "Copy deck" copies: SWUDB's JSON */
export interface ILimitedDecklist {
    metadata: { name: string; author: string };
    leader: { id: string; count: number };
    base: { id: string; count: number };
    deck: { id: string; count: number }[];
    sideboard: { id: string; count: number }[];
}

export class LimitedApiError extends Error {
    public constructor(message: string, public readonly status: number) {
        super(message);
    }
}

async function postAsync<T>(route: string, user: IUser | null, body: object = {}): Promise<T> {
    const response = await fetch(`${process.env.NEXT_PUBLIC_ROOT_URL}/api/limited/${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, user: getUserPayload(user) }),
        credentials: 'include',
    }).catch(() => {
        throw new LimitedApiError('The server does not answer. Try again in a moment.', 0);
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        // the deck validator answers with `errors` rather than a message
        throw new LimitedApiError(result.message ?? (result.errors ? 'The server does not accept that deck.' : 'Something went wrong on the server.'), response.status);
    }
    return result;
}

interface ILimitedState {
    isUnchanged?: undefined;
    sets: ILimitedSet[];
    event: ILimitedEvent | null;
}

/** The player's table and the sets there are; with the `version` the page shows, only whether that is still how it is */
export const getLimitedStateAsync = (user: IUser | null, version?: string) =>
    postAsync<ILimitedState | { isUnchanged: true }>('state', user, { version });

/** What a player does at their table, and what the server needs to know for it */
interface ILimitedActions {
    start: { kind: LimitedKind; set: string; withFriends: boolean; options: ILimitedOptions };
    join: { tableId: string };
    options: { eventId: string; options: ILimitedOptions };
    begin: { eventId: string };
    leave: { eventId: string };
    pick: { eventId: string; pickNumber: number; cardId: string };

    /** `seat` 0 is the player's own */
    'let-bot-pick': { eventId: string; seat: number; on: boolean };

    /** A game with a bot; without an opponent, a lobby for a friend from another table */
    play: { eventId: string; deck: ILimitedDeckChoice; opponentSeat?: number; strategy?: BotDifficulty };

    /** Asks a person for a game, or accepts theirs. `isUpdate` only changes the deck of one that still stands */
    challenge: { eventId: string; deck: ILimitedDeckChoice; seat: number; isUpdate?: boolean };

    /** Takes back a challenge, or turns one down */
    'end-challenge': { eventId: string; seat: number };

    /** Has the match of whoever is in the seat decided without a game */
    'call-match': { eventId: string; seat: number };
}

/** Does something at the table, and answers with the table after it: null once the player has left */
export const actLimitedAsync = async <TAction extends keyof ILimitedActions>(user: IUser | null, action: TAction, body: ILimitedActions[TAction]) =>
    (await postAsync<{ event: ILimitedEvent | null }>(action, user, body)).event;

export const suggestLimitedDeckAsync = async (user: IUser | null, eventId: string) =>
    (await postAsync<{ deck: ILimitedDeckChoice }>('suggest-deck', user, { eventId })).deck;

/** The query parameter an invitation to a table carries its id in */
export const InviteParam = 'table';

export const inviteLink = (event: ILimitedEvent) => `${window.location.origin}${LimitedPath}?${InviteParam}=${event.id}`;

/**
 * How long to wait before asking the server for the table again: a moment while friends could change it, and longer with
 * only bots, when all that can happen is a friend joining a Sealed event late. A game the player has just left takes the
 * server a moment to end, and its result should show soon.
 */
export function pollDelayMs(event: ILimitedEvent): number {
    if (event.isStarted && !event.game && event.opponents.every(({ isBot }) => isBot)) {
        return 10_000;
    }
    const waitsForPicks = event.draft != null && !event.canBuild && event.draft.pack.length === 0;
    return waitsForPicks ? 1000 : 2000;
}

/** The name of the player in a seat, as this player counts them: 0 is their own */
export const nameAt = ({ name, opponents }: ILimitedEvent, seat: number) => (seat === 0 ? name : opponents.find((opponent) => opponent.seat === seat)?.name ?? '');

/** This player's match in the latest round, unless they are out of the bracket */
export const ownMatch = ({ tournament }: ILimitedEvent) => tournament?.rounds[tournament.rounds.length - 1].find(({ seats }) => seats.includes(0));

/** Whom this player has to play now for the tournament, if anyone */
export function matchOpponent(event: ILimitedEvent): ILimitedOpponent | undefined {
    const match = ownMatch(event);
    return match && !match.isDecided ? event.opponents.find(({ seat }) => match.seats.includes(seat)) : undefined;
}

/** `Round 2 of 3`, or in a bracket `Semi-finals` */
export function roundName(round: number, roundCount: number, matches: MatchUps): string {
    const lastRounds = ['Final', 'Semi-finals', 'Quarter-finals'];
    return (matches === MatchUps.Bracket && lastRounds[roundCount - 1 - round]) || `Round ${round + 1} of ${roundCount}`;
}

/** Names in a sentence: `Ann`, `Ann and Ben`, `Ann, Ben and Cleo` */
export const joinNames = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** The page with a player's table, cards and deck */
export const LimitedPath = '/limited';

export const isLimitedLobby = (lobbyState: { gameFormat?: string; isPrivate?: boolean } | null | undefined) =>
    lobbyState?.gameFormat === SwuGameFormat.Limited && !!lobbyState.isPrivate;

/** The page a player goes to when they leave a game or its lobby: their Sealed or Draft deck if they played with one */
export const pathAfterGame = (lobbyState: Parameters<typeof isLimitedLobby>[0]) => (isLimitedLobby(lobbyState) ? LimitedPath : '/');

const count = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;

/** `2 wins, 1 loss` */
export const describeRecord = (wins: number, losses: number) => `${count(wins, 'win', 'wins')}, ${count(losses, 'loss', 'losses')}`;

const DeckStorageKey = 'limitedDeck';

interface IStoredDeck {
    eventId: string;
    deck: ILimitedDeckChoice;

    /** Whether the player has opened all their Sealed boosters */
    opened: boolean;
}

/** The deck being built is kept in the browser, so that a reload or a game does not lose it */
export function loadStoredDeck(eventId: string): Omit<IStoredDeck, 'eventId'> {
    try {
        const stored = JSON.parse(localStorage.getItem(DeckStorageKey) ?? 'null') as IStoredDeck | null;
        if (stored?.eventId === eventId && Array.isArray(stored.deck?.cards)) {
            return { deck: stored.deck, opened: !!stored.opened };
        }
    } catch {
        // nothing usable stored: start again
    }
    return { deck: EmptyDeck, opened: false };
}

export function storeDeck(eventId: string, deck: ILimitedDeckChoice, opened: boolean): void {
    try {
        localStorage.setItem(DeckStorageKey, JSON.stringify({ eventId, deck, opened }));
    } catch {
        // private browsing without storage: the deck lasts until the page is closed
    }
}

/** How many times each card is in the list */
export function countIds(ids: readonly string[]): Map<string, number> {
    const counts = new Map<string, number>();
    ids.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
    return counts;
}

/** How much more the card costs with this leader and base: 2 for each aspect they lack */
export function aspectPenalty(card: ILimitedCard, deckAspects: readonly string[]): number {
    const available = [...deckAspects];
    const missing = card.aspects.filter((aspect) => {
        const index = available.indexOf(aspect);
        if (index >= 0) {
            available.splice(index, 1);
        }
        return index < 0;
    });
    return 2 * missing.length;
}

const aspectOrder = ['vigilance', 'command', 'aggression', 'cunning', 'heroism', 'villainy'];
const aspectRank = (card: ILimitedCard) => (card.aspects.length === 0 ? aspectOrder.length : Math.min(...card.aspects.map((aspect) => aspectOrder.indexOf(aspect))));

export const byCost = (a: ILimitedCard, b: ILimitedCard) => a.cost - b.cost || aspectRank(a) - aspectRank(b) || a.title.localeCompare(b.title);
export const byAspect = (a: ILimitedCard, b: ILimitedCard) => aspectRank(a) - aspectRank(b) || a.cost - b.cost || a.title.localeCompare(b.title);

/** Each different card with its number of copies, in the order given. The first copy stands for them: the server sends special ones first */
export function groupCards(cards: readonly ILimitedCard[], order: (a: ILimitedCard, b: ILimitedCard) => number): { card: ILimitedCard; count: number }[] {
    const counts = countIds(cards.map(({ id }) => id));
    return [...new Map([...cards].reverse().map((card) => [card.id, card])).values()].sort(order).map((card) => ({ card, count: counts.get(card.id) ?? 1 }));
}

/** The pool's cards the deck does not use. It uses the first copies of a card, as the server takes it to */
export function leftInPool(pool: ILimitedPool, deck: ILimitedDeckChoice): ILimitedCard[] {
    const used = countIds(deck.cards);
    return pool.cards.filter(({ id }) => {
        const count = used.get(id) ?? 0;
        used.set(id, count - 1);
        return count <= 0;
    });
}

/** The deck's cards, leaving out any the pool does not have */
export function cardsOf(pool: ILimitedPool, deck: ILimitedDeckChoice): ILimitedCard[] {
    const copies = new Map<string, ILimitedCard[]>();
    pool.cards.forEach((card) => copies.set(card.id, [...(copies.get(card.id) ?? []), card]));
    return deck.cards.flatMap((id) => {
        const left = copies.get(id) ?? [];
        // more copies than there are, as in a deck from another pool: they look like the last
        return (left.length > 1 ? left.shift() : left[0]) ?? [];
    });
}

/** The deck as SWUDB's JSON, with the rest of the pool as its sideboard: every lobby's deck box takes it */
export function toDecklistJson(event: ILimitedEvent, deck: ILimitedDeckChoice): string {
    const entries = (ids: string[]) => [...countIds(ids)].map(([id, count]) => ({ id, count }));
    const decklist: ILimitedDecklist = {
        metadata: { name: `${event.setName} ${event.kind === LimitedKind.Sealed ? 'Sealed' : 'Draft'}`, author: 'Limited' },
        leader: { id: deck.leader ?? '', count: 1 },
        base: { id: deck.base ?? '', count: 1 },
        deck: entries(deck.cards),
        sideboard: entries(leftInPool(event.pool, deck).map(({ id }) => id)),
    };
    return JSON.stringify(decklist, null, 2);
}

/** What is still missing before the deck can be played, or null */
export function deckProblem(deck: ILimitedDeckChoice): string | null {
    if (!deck.leader) {
        return 'Choose a leader.';
    }
    if (!deck.base) {
        return 'Choose a base.';
    }
    const missing = LimitedDeckSize - deck.cards.length;
    return missing > 0 ? `Add ${missing} more card${missing === 1 ? '' : 's'}.` : null;
}
