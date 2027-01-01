import { CardStyle, LeaderBaseCardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { CardImageLocale, s3CardImageURL } from '@/app/_utils/s3Utils';

export interface IPrinting {
    set: string;
    number: number;

    /** C, U, R, L or S. Missing where the server doesn't know it, such as in a preview. */
    rarity?: string;
}

/** The formats a card's `legalIn` can have */
export enum LibraryFormat {
    Premier = 'premier',
    Eternal = 'eternal',
    TwinSuns = 'twinSuns',
}

/** One of a card's alternate arts, whose images are on the client's own site */
export interface ICardAltArt {
    id: string;
    family: string;
    variantType: string;
}

export type LibraryCardType = 'unit' | 'event' | 'upgrade' | 'leader' | 'base';

/** A card as the server describes it to the deck builder (forceteki's `DeckBuilderCardList.ts`) */
export interface ILibraryCard {
    id: string;
    title: string;
    subtitle?: string;
    type: LibraryCardType;
    aspects: string[];
    traits: string[];
    keywords: string[];
    arena?: string;
    cost?: number;
    power?: number;
    hp?: number;

    /** What the card adds as an upgrade: an upgrade's own numbers, or a Pilot's other ones */
    upgradePower?: number;
    upgradeHp?: number;
    unique: boolean;

    /** The other side of a leader that flips, where it differs */
    backSideTitle?: string;
    backSideAspects?: string[];
    text: string;
    setId: IPrinting;
    setCodes: IPrinting[];
    legalIn: LibraryFormat[];
    arts: ICardAltArt[];
    maxCopies?: number;
    deckSizeModifier?: number;
    unimplemented?: true;
}

export interface ILibraryCardList {
    minDeckSize: number;
    maxCardCopies: number;
    artRoot: string;
    sets: { code: string; released: boolean }[];
    cards: ILibraryCard[];
}

export interface IBinderSlot {
    number: number;

    /** None for a number the server has no card for, such as one not revealed yet */
    card: ILibraryCard | null;
}

export interface ILibrarySet {
    code: string;
    name: string;
    released: boolean;

    /** The set's cards in number order, one slot for every number */
    slots: IBinderSlot[];
}

/** What a search looks through on a card, folded with {@link foldText} */
export interface ICardSearchText {
    name: string;

    /** Without reminder text */
    ability: string;
    everything: string;
}

export interface ICardLibrary extends Omit<ILibraryCardList, 'sets'> {
    sets: ILibrarySet[];
    byId: Map<string, ILibraryCard>;

    /** By {@link printingCode}: every printing of a card, so a decklist may name any of them */
    byPrinting: Map<string, ILibraryCard>;

    /** By card id */
    searchText: Map<string, ICardSearchText>;
}

/** A set this list lacks goes by its code */
const setNames: Record<string, string> = {
    SOR: 'Spark of Rebellion',
    SHD: 'Shadows of the Galaxy',
    TWI: 'Twilight of the Republic',
    JTL: 'Jump to Lightspeed',
    LOF: 'Legends of the Force',
    IBH: 'Intro Battle: Hoth',
    SEC: 'Secrets of Power',
    LAW: 'A Lawless Time',
    TS26: 'Twin Suns 2026',
    ASH: 'Ashes of the Empire',
    HMW: 'Homeworlds',
    IC27: 'Icons 2027',
};

/** A printing as decklists write it: `SOR_005` */
export const printingCode = ({ set, number }: IPrinting): string => `${set}_${String(number).padStart(3, '0')}`;

/** Lower case, with no accents and plain quotes, so that "chirrut imwe" finds Chirrut Îmwe */
export const foldText = (text: string): string => text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‘’]/g, '\'')
    .replace(/[“”]/g, '"')
    .toLowerCase();

/** Without the explanations in parentheses, which name keywords that the card has nothing to do with */
export const withoutReminders = (text: string): string => text.replace(/\([^)]*\)/g, '');

const searchTextOf = (card: ILibraryCard): ICardSearchText => {
    const fold = (text: string) => foldText(text).replace(/\s+/g, ' ').trim();
    const name = fold([card.title, card.subtitle, card.backSideTitle].filter(Boolean).join(' '));
    const ability = fold(withoutReminders(card.text));
    const rest = [card.type, card.arena, ...card.traits, ...card.keywords].filter(Boolean).join(' ');
    return { name, ability, everything: [name, fold(rest), fold(card.text), fold(card.setCodes.map(printingCode).join(' '))].join('\n') };
};

export const buildCardLibrary = (list: ILibraryCardList): ICardLibrary => {
    const byPrinting = new Map<string, ILibraryCard>();
    for (const card of list.cards) {
        for (const printing of card.setCodes) {
            byPrinting.set(printingCode(printing), card);
        }
    }

    const sets = list.sets.map(({ code, released }) => {
        const numbers = list.cards.flatMap((card) => card.setCodes.filter((printing) => printing.set === code).map((printing) => printing.number));
        const slots = Array.from({ length: Math.max(0, ...numbers) }, (_, index) => ({
            number: index + 1,
            card: byPrinting.get(printingCode({ set: code, number: index + 1 })) ?? null,
        }));
        return { code, name: setNames[code] ?? code, released, slots };
    });

    return {
        ...list,
        sets,
        byId: new Map(list.cards.map((card) => [card.id, card])),
        byPrinting,
        searchText: new Map(list.cards.map((card) => [card.id, searchTextOf(card)])),
    };
};

/** Leaders and bases are printed sideways */
export const isLandscape = (card: ILibraryCard): boolean => card.type === 'leader' || card.type === 'base';

export interface ICardImageOptions {
    locale: CardImageLocale;

    /** One of the card's `arts`; the standard art when omitted or no longer on the server */
    artId?: string;

    /** The printing to show in its standard art; the newest when omitted */
    printing?: IPrinting;

    /** The leader's unit side rather than its leader side */
    unitSide?: boolean;
}

export const libraryCardImageURL = (library: ICardLibrary, card: ILibraryCard, { locale, artId, printing, unitSide }: ICardImageOptions): string => {
    const art = card.arts.find((candidate) => candidate.id === artId);
    const image = {
        id: card.id,
        setId: printing ?? card.setId,
        type: card.type,
        ...(art ? { art: { root: library.artRoot, id: art.id } } : {}),
    };
    return s3CardImageURL(image, locale, card.type === 'leader' && !unitSide ? LeaderBaseCardStyle.PlainLeader : CardStyle.Plain);
};

export const cardName = (card: ILibraryCard): string => (card.subtitle ? `${card.title}, ${card.subtitle}` : card.title);

export const fetchCardLibraryAsync = async (): Promise<ICardLibrary> => {
    const response = await fetch(`${process.env.NEXT_PUBLIC_ROOT_URL}/api/deck-builder/cards`);
    if (!response.ok) {
        throw new Error(`The server answered ${response.status}`);
    }
    return buildCardLibrary(await response.json());
};
