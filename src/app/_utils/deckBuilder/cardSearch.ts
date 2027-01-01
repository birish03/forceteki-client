import { cardName, type ICardLibrary, type ILibraryCard, printingCode } from './cardLibrary';
import type { ICardQuery } from './cardQuery';
import { AlignmentAspects, ColourAspects } from './deckDraft';
import { uncoveredAspects } from './deckRules';

export enum CardSort {
    Cost = 'cost',
    Name = 'name',
    Number = 'number',
    Power = 'power',
}

export interface ICardFilters {

    /** What is in the search box, for `parseCardQuery` */
    text: string;

    /** Cards with any of these; `none` for cards with no aspect */
    aspects: string[];
    types: string[];

    /** With 8 for every cost from 8 up */
    costs: number[];
    set: string;
    keyword: string;
    trait: string;

    /** Only cards the chosen leaders and base play at no extra cost */
    inAspect: boolean;
    highlighted: boolean;
    hidePulled: boolean;
    sort: CardSort;
}

export const NoFilters: ICardFilters = {
    text: '',
    aspects: [],
    types: [],
    costs: [],
    set: '',
    keyword: '',
    trait: '',
    inAspect: false,
    highlighted: false,
    hidePulled: false,
    sort: CardSort.Cost,
};

/** The draft, as far as the filters look at it */
export interface ISearchContext {
    provided: string[];
    highlighted: ReadonlySet<string>;
    pulled: ReadonlySet<string>;
}

/** Playable cards first: what a leader costs to deploy says little beside them, and a base has no cost */
const costGroupOf = (card: ILibraryCard): number => (card.type === 'base' ? 2 : card.type === 'leader' ? 1 : 0);

const aspectOrder = [...ColourAspects, ...AlignmentAspects];

const compareBy: Record<CardSort, (a: ILibraryCard, b: ILibraryCard, library: ICardLibrary) => number> = {
    [CardSort.Cost]: (a, b) => costGroupOf(a) - costGroupOf(b) || (a.cost ?? 0) - (b.cost ?? 0) || aspectOrder.indexOf(a.aspects[0]) - aspectOrder.indexOf(b.aspects[0]),
    [CardSort.Name]: () => 0,
    [CardSort.Number]: (a, b, library) => {
        const order = library.sets.map((set) => set.code);
        return order.indexOf(a.setCodes[0].set) - order.indexOf(b.setCodes[0].set) || a.setCodes[0].number - b.setCodes[0].number;
    },
    [CardSort.Power]: (a, b) => (b.power ?? -1) - (a.power ?? -1),
};

/** The cards that match both the search box and the filters. Those with the typed words in their name come first. */
export const searchCards = (library: ICardLibrary, query: ICardQuery, filters: ICardFilters, context: ISearchContext): ILibraryCard[] => {
    const found = library.cards.filter((card) =>
        query.matches(card) &&
        (filters.aspects.length === 0 || filters.aspects.some((aspect) => (aspect === 'none' ? card.aspects.length === 0 : card.aspects.includes(aspect)))) &&
        (filters.types.length === 0 || filters.types.includes(card.type)) &&
        (filters.costs.length === 0 || (card.cost !== undefined && filters.costs.includes(Math.min(8, card.cost)))) &&
        (!filters.set || card.setCodes.some((printing) => printing.set === filters.set)) &&
        (!filters.keyword || card.keywords.includes(filters.keyword)) &&
        (!filters.trait || card.traits.includes(filters.trait)) &&
        (!filters.inAspect || card.type === 'leader' || card.type === 'base' || uncoveredAspects(card, context.provided).length === 0) &&
        (!filters.highlighted || context.highlighted.has(card.id)) &&
        (!filters.hidePulled || !context.pulled.has(card.id))
    );

    const inName = new Set(query.plainText ? found.filter((card) => library.searchText.get(card.id)!.name.includes(query.plainText)) : []);
    return found.sort((a, b) =>
        Number(inName.has(b)) - Number(inName.has(a)) ||
        compareBy[filters.sort](a, b, library) ||
        cardName(a).localeCompare(cardName(b)) ||
        printingCode(a.setId).localeCompare(printingCode(b.setId))
    );
};
