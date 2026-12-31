import { randomUUID } from '@/app/_utils/randomUUID';
import { cardName, type ICardLibrary, type ILibraryCard } from './cardLibrary';
import { cardSizeOf, findFreeSpot, hasHeader, type IRect, layOutPiles, PileHeader, pileRect, TableMargin } from './tableLayout';

/** One copy of a card in a draft. The key stays with it wherever it is moved. */
export interface IDraftCard {
    key: string;
    cardId: string;
}

/** Cards lying on the table together, the last one on top. A card by itself is a pile of one. */
export interface IPile {
    id: string;
    name: string;
    x: number;
    y: number;
    cards: IDraftCard[];
}

/** A deck being built: everything pulled so far and where it lies */
export interface IDeckDraft {
    id: string;
    name: string;
    updatedAt: number;
    leaders: [IDraftCard | null, IDraftCard | null];
    base: IDraftCard | null;

    /** The last pile lies on top of the others */
    piles: IPile[];
    cut: IDraftCard[];

    /** Cards set aside to swap in later: kept with the deck, but not part of it */
    drawer: IDraftCard[];

    /** Card ids the player marked as a reminder, whether or not they are in the deck */
    highlighted: string[];

    /** The alternate art chosen for a card, by card id; a card that isn't here has its standard art */
    arts: Record<string, string>;
}

export type DropTarget =
  | { type: 'spot'; x: number; y: number } |
  { type: 'pile'; pileId: string; index: number } |

  /** Each card by itself in the first open space */
  { type: 'free' } |
  { type: 'cut' } |
  { type: 'drawer' } |
  { type: 'leader'; index: 0 | 1 } |
  { type: 'base' };

export enum TidyBy {
    Straighten = 'straighten',
    Cost = 'cost',
    Aspect = 'aspect',
    Type = 'type',
    Highlighted = 'highlighted',
}

/** What a change needs to know besides the draft */
export interface ITable {
    library: ICardLibrary;

    /** How wide the part of the table in view is, in table units */
    width: number;
}

export const createDraft = (name: string): IDeckDraft => ({
    id: randomUUID(),
    name,
    updatedAt: Date.now(),
    leaders: [null, null],
    base: null,
    piles: [],
    cut: [],
    drawer: [],
    highlighted: [],
    arts: {},
});

export const createDraftCard = (cardId: string): IDraftCard => ({ key: randomUUID(), cardId });

const present = (cards: (IDraftCard | null)[]): IDraftCard[] => cards.filter((card): card is IDraftCard => card !== null);

/** Every card in the deck: on the table and in the leader and base places, but not the cut ones or those in the drawer */
export const deckCards = (draft: IDeckDraft): IDraftCard[] =>
    [...present([...draft.leaders, draft.base]), ...draft.piles.flatMap((pile) => pile.cards)];

/** The cards that count towards the deck's size */
export const mainDeckCards = (draft: IDeckDraft, library: ICardLibrary): ILibraryCard[] => draft.piles
    .flatMap((pile) => pile.cards)
    .map((card) => library.byId.get(card.cardId))
    .filter((card): card is ILibraryCard => !!card && card.type !== 'leader' && card.type !== 'base');

export const findDraftCard = (draft: IDeckDraft, key: string): IDraftCard | undefined =>
    [...deckCards(draft), ...draft.cut, ...draft.drawer].find((card) => card.key === key);

/** Whether the deck may take another copy of a card */
export const hasRoomFor = (draft: IDeckDraft, library: ICardLibrary, cardId: string): boolean =>
    deckCards(draft).filter((card) => card.cardId === cardId).length < (library.byId.get(cardId)?.maxCopies ?? library.maxCardCopies);

const withoutCards = (draft: IDeckDraft, keys: ReadonlySet<string>): IDeckDraft => {
    const keep = (card: IDraftCard | null) => (card && !keys.has(card.key) ? card : null);
    return {
        ...draft,
        leaders: [keep(draft.leaders[0]), keep(draft.leaders[1])],
        base: keep(draft.base),
        piles: draft.piles
            .map((pile) => ({ ...pile, cards: pile.cards.filter((card) => !keys.has(card.key)) }))
            .filter((pile) => pile.cards.length > 0),
        cut: draft.cut.filter((card) => !keys.has(card.key)),
        drawer: draft.drawer.filter((card) => !keys.has(card.key)),
    };
};

/** The space a pile takes up, its header included, so that a new card doesn't cover the name */
const takenBy = (pile: IPile, library: ICardLibrary): IRect => {
    const rect = pileRect(pile, library);
    return hasHeader(pile) ? { ...rect, y: rect.y - PileHeader, height: rect.height + PileHeader } : rect;
};

const layOutInOpenSpace = (draft: IDeckDraft, cards: IDraftCard[], { library, width }: ITable): IDeckDraft => {
    const taken = draft.piles.map((pile) => takenBy(pile, library));
    const added = cards.map((card) => {
        const size = cardSizeOf(library.byId.get(card.cardId));
        const spot = findFreeSpot(taken, size, width);
        taken.push({ ...spot, ...size });
        return { id: randomUUID(), name: '', ...spot, cards: [card] };
    });
    return { ...draft, piles: [...draft.piles, ...added] };
};

const onTable = (x: number, y: number) => ({ x: Math.max(TableMargin / 2, x), y: Math.max(PileHeader, y) });

/**
 * Puts cards somewhere, taking them from wherever they are in the draft; a card that isn't in it yet is added. A leader or
 * base already in the place given goes back on the table.
 */
export const placeCards = (draft: IDeckDraft, cards: IDraftCard[], target: DropTarget, table: ITable): IDeckDraft => {
    const keys = new Set(cards.map((card) => card.key));
    const rest = withoutCards(draft, keys);

    switch (target.type) {
        case 'cut':
            return { ...rest, cut: [...rest.cut, ...cards] };
        case 'drawer':
            return { ...rest, drawer: [...rest.drawer, ...cards] };
        case 'free':
            return layOutInOpenSpace(rest, cards, table);
        case 'spot':
            return { ...rest, piles: [...rest.piles, { id: randomUUID(), name: '', ...onTable(target.x, target.y), cards }] };
        case 'pile': {
            const pile = rest.piles.find((candidate) => candidate.id === target.pileId);
            const pileBefore = draft.piles.find((candidate) => candidate.id === target.pileId);
            if (!pile || !pileBefore) {
                return layOutInOpenSpace(rest, cards, table);
            }
            // the place was found with the moved cards still in the pile
            const index = target.index - pileBefore.cards.slice(0, target.index).filter((card) => keys.has(card.key)).length;
            const joined = { ...pile, cards: [...pile.cards.slice(0, index), ...cards, ...pile.cards.slice(index)] };
            return { ...rest, piles: [...rest.piles.filter((candidate) => candidate.id !== pile.id), joined] };
        }
        case 'leader': {
            // a leader moved to the other leader's place swaps with it
            const from = draft.leaders.findIndex((leader) => leader?.key === cards[0].key);
            const displaced = rest.leaders[target.index];
            const leaders: IDeckDraft['leaders'] = [...rest.leaders];
            leaders[target.index] = cards[0];
            if (displaced && from !== -1) {
                leaders[from] = displaced;
            }
            const placed = { ...rest, leaders };
            return displaced && from === -1 ? layOutInOpenSpace(placed, [displaced], table) : placed;
        }
        case 'base': {
            const displaced = rest.base;
            const placed = { ...rest, base: cards[0] };
            return displaced ? layOutInOpenSpace(placed, [displaced], table) : placed;
        }
    }
};

/** Where a card goes when it is pulled without saying where: an empty leader or base place, or open space on the table */
export const defaultTargetFor = (draft: IDeckDraft, card: ILibraryCard): DropTarget => {
    if (card.type === 'leader') {
        const index = draft.leaders.indexOf(null);
        return index === -1 ? { type: 'free' } : { type: 'leader', index: index as 0 | 1 };
    }
    return card.type === 'base' && !draft.base ? { type: 'base' } : { type: 'free' };
};

/** Takes a card into the deck: out of the drawer or the cut cards when it is there, else a new copy. Null when the deck has its limit. */
export const pullCard = (draft: IDeckDraft, cardId: string, target: DropTarget, table: ITable): { draft: IDeckDraft; key: string } | null => {
    if (!hasRoomFor(draft, table.library, cardId)) {
        return null;
    }
    const card = [...draft.drawer, ...draft.cut].find((candidate) => candidate.cardId === cardId) ?? createDraftCard(cardId);
    return { draft: placeCards(draft, [card], target, table), key: card.key };
};

/** Puts cards back in the binder, leaving no trace of them in the draft */
export const removeCards = (draft: IDeckDraft, keys: string[]): IDeckDraft => withoutCards(draft, new Set(keys));

export const movePile = (draft: IDeckDraft, pileId: string, x: number, y: number): IDeckDraft => {
    const pile = draft.piles.find((candidate) => candidate.id === pileId);
    return pile
        ? { ...draft, piles: [...draft.piles.filter((candidate) => candidate !== pile), { ...pile, ...onTable(x, y) }] }
        : draft;
};

export const renamePile = (draft: IDeckDraft, pileId: string, name: string): IDeckDraft => ({
    ...draft,
    piles: draft.piles.map((pile) => (pile.id === pileId ? { ...pile, name: name.trim() } : pile)),
});

/** Marks every card given, or unmarks them when all of them are marked already */
export const toggleHighlight = (draft: IDeckDraft, cardIds: string[]): IDeckDraft => {
    const marked = new Set(draft.highlighted);
    const unmark = cardIds.every((cardId) => marked.has(cardId));
    cardIds.forEach((cardId) => (unmark ? marked.delete(cardId) : marked.add(cardId)));
    return { ...draft, highlighted: [...marked] };
};

export const chooseArt = (draft: IDeckDraft, cardId: string, artId: string | undefined): IDeckDraft => {
    const arts = { ...draft.arts };
    if (artId) {
        arts[cardId] = artId;
    } else {
        delete arts[cardId];
    }
    return { ...draft, arts };
};

export const ColourAspects = ['vigilance', 'command', 'aggression', 'cunning'];
export const AlignmentAspects = ['heroism', 'villainy'];
export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** A pile's name when sorting, and where it comes in the order */
const groupOf = (card: ILibraryCard, by: TidyBy, highlighted: ReadonlySet<string>): { order: number; name: string } => {
    if (by === TidyBy.Highlighted) {
        return highlighted.has(card.id) ? { order: 0, name: 'Highlighted' } : { order: 1, name: 'The rest' };
    }
    if (card.type === 'leader' || card.type === 'base') {
        return card.type === 'leader' ? { order: 0, name: 'Leaders' } : { order: 1, name: 'Bases' };
    }
    if (by === TidyBy.Cost) {
        const cost = card.cost ?? 0;
        return cost >= 8 ? { order: 10, name: 'Cost 8+' } : { order: 2 + cost, name: `Cost ${cost}` };
    }
    if (by === TidyBy.Type) {
        switch (card.type) {
            case 'unit': return card.arena === 'space' ? { order: 3, name: 'Space units' } : { order: 2, name: 'Ground units' };
            case 'event': return { order: 4, name: 'Events' };
            case 'upgrade': return { order: 5, name: 'Upgrades' };
        }
    }
    const colours = ColourAspects.filter((aspect) => card.aspects.includes(aspect));
    if (colours.length === 1) {
        return { order: 2 + ColourAspects.indexOf(colours[0]), name: capitalize(colours[0]) };
    }
    if (colours.length > 1) {
        return { order: 6 + ColourAspects.indexOf(colours[0]), name: colours.map(capitalize).join(' + ') };
    }
    const alignment = AlignmentAspects.find((aspect) => card.aspects.includes(aspect));
    return alignment ? { order: 20 + AlignmentAspects.indexOf(alignment), name: capitalize(alignment) } : { order: 30, name: 'No aspect' };
};

/** Sorts everything on the table into named piles, or only lines up the piles there are */
export const tidyTable = (draft: IDeckDraft, by: TidyBy, { library, width }: ITable): IDeckDraft => {
    if (by === TidyBy.Straighten) {
        // piles whose tops are about level are one row
        const rowOf = (pile: IPile) => Math.round(pile.y / 110);
        const inOrder = [...draft.piles].sort((a, b) => rowOf(a) - rowOf(b) || a.x - b.x);
        return { ...draft, piles: layOutPiles(inOrder, library, width) };
    }

    const highlighted = new Set(draft.highlighted);
    const groups = new Map<string, { order: number; cards: { draftCard: IDraftCard; card: ILibraryCard }[] }>();
    for (const draftCard of draft.piles.flatMap((pile) => pile.cards)) {
        const card = library.byId.get(draftCard.cardId);
        if (card) {
            const { order, name } = groupOf(card, by, highlighted);
            const group = groups.get(name) ?? { order, cards: [] };
            group.cards.push({ draftCard, card });
            groups.set(name, group);
        }
    }
    const piles = [...groups]
        .sort(([nameA, a], [nameB, b]) => a.order - b.order || nameA.localeCompare(nameB))
        .map(([name, { cards }]) => ({
            id: randomUUID(),
            name,
            x: 0,
            y: 0,
            cards: cards
                .sort((a, b) => (a.card.cost ?? 0) - (b.card.cost ?? 0) || cardName(a.card).localeCompare(cardName(b.card)))
                .map(({ draftCard }) => draftCard),
        }));
    return { ...draft, piles: layOutPiles(piles, library, width) };
};
