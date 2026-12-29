import type { IUser } from '@/app/_contexts/UserTypes';
import { BotDifficulty } from '@/app/_constants/constants';
import { getUserPayload } from '@/app/_utils/ServerAndLocalStorageUtils';

/** Sealed and Draft against bots, as the server runs them (forceteki's `server/limited/`) */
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

export interface ILimitedOpponent {
    seat: number;
    name: string;
    leaders: ILimitedCard[];
    played: boolean;
}

export interface ILimitedEvent {
    id: string;
    kind: LimitedKind;
    set: string;
    setName: string;
    boosters?: IBooster[];
    draft?: IDraftState;
    pool: ILimitedPool;
    canBuild: boolean;
    opponents: ILimitedOpponent[];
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
        throw new LimitedApiError(result.message ?? 'Something went wrong on the server.', response.status);
    }
    return result;
}

export const getLimitedStateAsync = (user: IUser | null) =>
    postAsync<{ sets: ILimitedSet[]; event: ILimitedEvent | null }>('state', user);

export const startLimitedAsync = async (user: IUser | null, kind: LimitedKind, set: string) =>
    (await postAsync<{ event: ILimitedEvent }>('start', user, { kind, set })).event;

export const pickLimitedCardAsync = async (user: IUser | null, eventId: string, pickNumber: number, cardId: string) =>
    (await postAsync<{ event: ILimitedEvent }>('pick', user, { eventId, pickNumber, cardId })).event;

export const suggestLimitedDeckAsync = async (user: IUser | null, eventId: string) =>
    (await postAsync<{ deck: ILimitedDeckChoice }>('suggest-deck', user, { eventId })).deck;

/** Opens a private lobby with the deck, against the bot in the seat given, or for a friend to join if none is */
export const playLimitedAsync = (user: IUser | null, eventId: string, deck: ILimitedDeckChoice, opponent?: { seat: number; difficulty: BotDifficulty }) =>
    postAsync<{ success: boolean }>('play', user, { eventId, deck, ...(opponent ? { opponentSeat: opponent.seat, strategy: opponent.difficulty } : {}) });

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

/** Each different card with its number of copies, in the order given */
export function groupCards(cards: readonly ILimitedCard[], order: (a: ILimitedCard, b: ILimitedCard) => number): { card: ILimitedCard; count: number }[] {
    const counts = countIds(cards.map(({ id }) => id));
    return [...new Map(cards.map((card) => [card.id, card])).values()].sort(order).map((card) => ({ card, count: counts.get(card.id) ?? 1 }));
}

/** The pool's cards the deck does not use */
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
    const byId = new Map(pool.cards.map((card) => [card.id, card]));
    return deck.cards.flatMap((id) => byId.get(id) ?? []);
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
