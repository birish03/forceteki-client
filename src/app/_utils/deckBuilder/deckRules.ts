import { cardName, type ICardLibrary, type ILibraryCard } from './cardLibrary';
import { deckCards, type IDeckDraft, mainDeckCards } from './deckDraft';

/**
 * The aspect icons of a card that the leaders and base don't cover; each makes it cost 2 more. A card with an icon twice
 * needs it twice.
 */
export const uncoveredAspects = (card: ILibraryCard, provided: string[]): string[] => {
    const left = [...provided];
    return card.aspects.filter((aspect) => {
        const index = left.indexOf(aspect);
        if (index === -1) {
            return true;
        }
        left.splice(index, 1);
        return false;
    });
};

/** The aspect icons the draft's leaders and base give the deck */
export const providedAspects = (draft: IDeckDraft, library: ICardLibrary): string[] =>
    [...draft.leaders, draft.base].flatMap((card) => (card ? library.byId.get(card.cardId)?.aspects ?? [] : []));

export interface IDeckStatus {
    count: number;
    minimum: number;

    /** What keeps the deck from being played */
    problems: string[];

    /** What the player may want to know, though the deck can be played */
    notes: string[];

    /** How many cards cost 0, 1, 2, ... with everything from 8 up in the last */
    costCurve: number[];
}

/** Checks a draft as the server will check the deck (`DeckValidator` in forceteki, for Twin Suns) */
export const deckStatusOf = (draft: IDeckDraft, library: ICardLibrary): IDeckStatus => {
    const cards = mainDeckCards(draft, library);
    const leaders = draft.leaders.map((leader) => (leader ? library.byId.get(leader.cardId) : undefined));
    const base = draft.base ? library.byId.get(draft.base.cardId) : undefined;
    const minimum = library.minDeckSize + (base?.deckSizeModifier ?? 0);

    const problems: string[] = [];
    const missingLeaders = leaders.filter((leader) => !leader).length;
    if (missingLeaders > 0) {
        problems.push(missingLeaders === 2 ? 'Pick two leaders' : 'Pick a second leader');
    }
    if (leaders.some((leader) => leader?.aspects.includes('heroism')) && leaders.some((leader) => leader?.aspects.includes('villainy'))) {
        problems.push('A Heroism leader can\'t team up with a Villainy leader');
    }
    if (!base) {
        problems.push('Pick a base');
    }
    if (cards.length < minimum) {
        problems.push(`Add ${minimum - cards.length} more ${minimum - cards.length === 1 ? 'card' : 'cards'}`);
    }

    const notes: string[] = [];
    if (missingLeaders === 0 && base) {
        const provided = providedAspects(draft, library);
        const penalized = cards.filter((card) => uncoveredAspects(card, provided).length > 0).length;
        if (penalized > 0) {
            notes.push(`${penalized} ${penalized === 1 ? 'card costs' : 'cards cost'} extra: your leaders and base don't cover all their aspects`);
        }
    }
    const unimplemented = deckCards(draft)
        .map((card) => library.byId.get(card.cardId))
        .filter((card): card is ILibraryCard => !!card?.unimplemented);
    if (unimplemented.length > 0) {
        notes.push(`Not playable on this site yet: ${unimplemented.map(cardName).join('; ')}`);
    }

    const costCurve = Array<number>(9).fill(0);
    cards.forEach((card) => costCurve[Math.min(8, card.cost ?? 0)]++);
    return { count: cards.length, minimum, problems, notes, costCurve };
};
