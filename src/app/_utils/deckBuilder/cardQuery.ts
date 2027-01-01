import { foldText, type ICardLibrary, type ILibraryCard, type IPrinting, LibraryFormat, withoutReminders } from './cardLibrary';
import { AlignmentAspects, ColourAspects } from './deckDraft';

// What can be written in the deck builder's search box: plain words, and SWUDB's search syntax (https://swudb.com/syntax),
// so that a search works the same in both. Where that page leaves a rule open, this does what SWUDB's own search does.

export interface ICardQuery {
    matches: (card: ILibraryCard) => boolean;

    /** The words typed on their own, to put the cards with them in their name first */
    plainText: string;

    /** What was left out of the search, and why */
    notices: string[];
}

enum Comparison {
    Has = ':',
    Equal = '=',
    NotEqual = '!=',
    Less = '<',
    LessOrEqual = '<=',
    Greater = '>',
    GreaterOrEqual = '>=',
}

/** Asked of a card and one of its printings, as set, number and rarity belong to a printing: `cn:95 set:sor` is one card */
type Condition = (card: ILibraryCard, printing: IPrinting) => boolean;

/** Makes a condition of what follows a search word, or says what is wrong with it */
type FieldReader = (comparison: Comparison, value: string, library: ICardLibrary) => Condition | string;

/** For a field that is or isn't what was written, and has no order */
const isOrIsNot = (comparison: Comparison, condition: Condition): Condition | string => {
    switch (comparison) {
        case Comparison.Has:
        case Comparison.Equal:
            return condition;
        case Comparison.NotEqual:
            return (card, printing) => !condition(card, printing);
        default:
            return `“${comparison}” only works with numbers, aspects and sets.`;
    }
};

/** The only name that starts with what was written, so that a few letters are enough */
const nameStartingWith = (names: readonly string[], value: string): string | undefined => {
    const found = names.filter((name) => name.startsWith(value));
    return names.find((name) => name === value) ?? (found.length === 1 ? found[0] : undefined);
};

// ----------------Numbers----------------//

/** A card that is played as a unit or as an upgrade has power and HP for each, which aren't to be mixed up */
enum StatSide {
    Unit,
    Bonus,
}

interface IStat {
    value: number;
    side?: StatSide;
}

const stat = (value: number | undefined, side?: StatSide): IStat[] => (value === undefined ? [] : [{ value, side }]);
const unitStat = (card: ILibraryCard, value: number | undefined): number | undefined => (card.type === 'upgrade' ? undefined : value);

const costOf = (card: ILibraryCard) => stat(card.cost);
const numberFields: Record<string, (card: ILibraryCard) => IStat[]> = {
    cost: costOf,
    r: costOf,
    resources: costOf,
    power: (card) => [...stat(unitStat(card, card.power), StatSide.Unit), ...stat(card.upgradePower, StatSide.Bonus)],
    hp: (card) => [...stat(unitStat(card, card.hp), StatSide.Unit), ...stat(card.upgradeHp, StatSide.Bonus)],
    poweronly: (card) => stat(unitStat(card, card.power)),
    hponly: (card) => stat(unitStat(card, card.hp)),
    powerbonus: (card) => stat(card.upgradePower),
    hpbonus: (card) => stat(card.upgradeHp),
};

const comparesNumbers: Record<Comparison, (left: number, right: number) => boolean> = {
    [Comparison.Has]: (left, right) => left === right,
    [Comparison.Equal]: (left, right) => left === right,
    [Comparison.NotEqual]: (left, right) => left !== right,
    [Comparison.Less]: (left, right) => left < right,
    [Comparison.LessOrEqual]: (left, right) => left <= right,
    [Comparison.Greater]: (left, right) => left > right,
    [Comparison.GreaterOrEqual]: (left, right) => left >= right,
};

/** A card without the number never matches, not even with `!=`. A Pilot matches if it does as a unit or as an upgrade. */
const readNumber = (name: string): FieldReader => (comparison, value) => {
    const other = numberFields[value];
    if (!other && !/^\d+$/.test(value)) {
        return `“${name}” needs a number, or something to compare it with, as in cost<power.`;
    }
    const compares = comparesNumbers[comparison];
    return (card) => {
        const rights = other ? other(card) : stat(Number(value));
        return numberFields[name](card).some((left) => rights.some((right) =>
            (left.side === undefined || right.side === undefined || left.side === right.side) && compares(left.value, right.value)));
    };
};

// ----------------Aspects----------------//

const aspectNames = [...ColourAspects, ...AlignmentAspects];
const aspectOfColour: Record<string, string> = {
    blue: 'vigilance',
    green: 'command',
    red: 'aggression',
    yellow: 'cunning',
    white: 'heroism',
    black: 'villainy',
};

/** The colours' letters, K for black */
const aspectOfLetter: Record<string, string> = { b: 'vigilance', g: 'command', r: 'aggression', y: 'cunning', w: 'heroism', k: 'villainy' };

const aspectsIn = (value: string): string[] | undefined => {
    if (/^[bgrywk]+$/.test(value)) {
        return [...value].map((letter) => aspectOfLetter[letter]);
    }
    const aspect = aspectOfColour[value] ?? nameStartingWith(aspectNames, value);
    return aspect ? [aspect] : undefined;
};

/** Whether these aspects have all of the others, and twice what the others have twice */
const covers = (aspects: string[], others: string[]): boolean => {
    const left = [...aspects];
    return others.every((aspect) => {
        const index = left.indexOf(aspect);
        return index >= 0 && left.splice(index, 1).length > 0;
    });
};

const comparesAspects: Record<Comparison, (aspects: string[], asked: string[]) => boolean> = {
    [Comparison.Has]: covers,
    [Comparison.GreaterOrEqual]: covers,
    [Comparison.Equal]: (aspects, asked) => aspects.length === asked.length && covers(aspects, asked),
    [Comparison.Greater]: (aspects, asked) => aspects.length > asked.length && covers(aspects, asked),
    // what a deck of these aspects can play: a card with one of them twice too, and a card with none
    [Comparison.LessOrEqual]: (aspects, asked) => aspects.every((aspect) => asked.includes(aspect)),
    [Comparison.Less]: (aspects, asked) => aspects.every((aspect) => asked.includes(aspect)) && aspects.length < asked.length,
    [Comparison.NotEqual]: (aspects, asked) => !aspects.some((aspect) => asked.includes(aspect)),
};

/** A leader that flips has the aspects of its other side too, and `frontaspect` and `backaspect` ask for one of them */
const readAspects = (sidesOf: (card: ILibraryCard) => string[][]): FieldReader => (comparison, value) => {
    const asked = aspectsIn(value);
    if (!asked) {
        return `“${value}” isn't an aspect. Write its name, or the letters of its colors: b, g, r, y, w (Heroism) and k (Villainy).`;
    }
    return (card) => sidesOf(card).some((aspects) => comparesAspects[comparison](aspects, asked));
};

const anyAspect = readAspects((card) => (card.backSideAspects ? [card.aspects, card.backSideAspects] : [card.aspects]));

// ----------------Keywords----------------//

/** A keyword printed at the start of a line, alone or after others: "Raid 1", "Ambush, Overwhelm", "Plot" */
const hasKeyword = (card: ILibraryCard, keyword: string, keywords: string): boolean =>
    new RegExp(`^(?:(?:${keywords})(?: \\d+)?,? )*${keyword}\\b`, 'im').test(withoutReminders(card.text));

/**
 * A keyword the card only has at times: "While this unit is undamaged, it gains Sentinel", "Coordinate - Ambush". One that it
 * gives to another card doesn't count, so "it" has to be this unit.
 */
const canGainKeyword = (card: ILibraryCard, keyword: string): boolean =>
    [
        `\\b(?:this unit|this (?:unit|is)\\b[^.]*\\b(?:it|he|she|they))(?: (?:gets|loses) [^.,]* and)? gains?\\b[^.]*\\b${keyword}\\b`,
        `\\bgive this unit\\b[^.]*\\b${keyword}\\b`,
        `\\bsame is true for [^.]*\\b${keyword}\\b`,
        `^coordinate\\W+${keyword}\\b`,
    ].some((wording) => new RegExp(wording, 'im').test(withoutReminders(card.text)));

const readKeyword: FieldReader = (comparison, value, library) => {
    const keywords = [...new Set(library.cards.flatMap((card) => card.keywords))];
    const keyword = nameStartingWith(keywords, value);
    if (!keyword) {
        return `“${value}” isn't a keyword.`;
    }
    const always: Condition = (card) => card.keywords.includes(keyword) && hasKeyword(card, keyword, keywords.join('|'));
    return isOrIsNot(comparison, comparison === Comparison.Equal
        ? always
        : (card, printing) => always(card, printing) || (card.type !== 'event' && card.type !== 'upgrade' && card.keywords.includes(keyword) && canGainKeyword(card, keyword)));
};

// ----------------Everything else----------------//

const typeOfLetter: Record<string, string> = { l: 'leader', b: 'base', u: 'unit', e: 'event', a: 'upgrade' };
const typeNames = Object.values(typeOfLetter);

const letterOfRarity: Record<string, string> = { special: 'S', common: 'C', uncommon: 'U', rare: 'R', legendary: 'L' };

const formatNames: Record<string, LibraryFormat> = {
    p: LibraryFormat.Premier,
    premier: LibraryFormat.Premier,
    e: LibraryFormat.Eternal,
    eternal: LibraryFormat.Eternal,
    tw: LibraryFormat.TwinSuns,
    ts: LibraryFormat.TwinSuns,
    twinsuns: LibraryFormat.TwinSuns,
};

/** The families of alternate art on the server (forceteki's `CardArtFamily`) that each variant is */
const artFamilies: Record<string, string[]> = {
    hyperspace: ['hyperspace'],
    showcase: ['showcase'],
    prestige: ['prestige'],
    organizedplay: ['weeklyPlay', 'promo'],
};
const variantOfLetter: Record<string, string> = { n: 'normal', h: 'hyperspace', s: 'showcase', p: 'prestige', op: 'organizedplay' };

const isType = (type: string): Condition => (card) => card.type === type;
const isRarity = (name: string): Condition => (_card, printing) => printing.rarity === letterOfRarity[name];

/** What can follow `is:` and `isnot:` */
const qualities: Record<string, Condition> = {
    ...Object.fromEntries(typeNames.map((type) => [type, isType(type)])),
    ...Object.fromEntries(Object.keys(letterOfRarity).map((name) => [name, isRarity(name)])),
    double: (card) => new Set(card.aspects).size < card.aspects.length,
    maindeck: (card) => card.type !== 'leader' && card.type !== 'base',
    unique: (card) => card.unique,
    vanilla: (card) => !card.text.trim(),
};

const unknownHere = (what: string): string => `The deck builder doesn't know ${what}, so that was left out.`;

const readQuality = (isNegated: boolean): FieldReader => (comparison, value) => {
    if (['foil', 'mine', 'stamped', 'token'].includes(value)) {
        return value === 'token' ? 'There are no tokens in the deck builder, so that was left out.' : unknownHere(value === 'mine' ? 'which cards you own' : 'about foils and stamps');
    }
    const quality = nameStartingWith(Object.keys(qualities), value);
    return quality
        ? isOrIsNot(comparison, isNegated ? (card, printing) => !qualities[quality](card, printing) : qualities[quality])
        : `“is:${value}” doesn't exist. Try is:unit, is:unique, is:double, is:vanilla or is:rare.`;
};

/** As on SWUDB, the name is the first line of it and the title the second: "Darth Vader", "Dark Lord of the Sith" */
const readName: FieldReader = (comparison, value) => isOrIsNot(comparison, (card) => [card.title, card.backSideTitle ?? ''].some((name) => foldText(name).includes(value)));
const readTitle: FieldReader = (comparison, value) => isOrIsNot(comparison, (card) => foldText(card.subtitle ?? '').includes(value));
const readAbility: FieldReader = (comparison, value, library) => isOrIsNot(comparison, (card) => library.searchText.get(card.id)!.ability.includes(value));
const readTrait: FieldReader = (comparison, value) => isOrIsNot(comparison, (card) => card.traits.some((trait) => foldText(trait).includes(value)));
const readUnique: FieldReader = (comparison, value) => isOrIsNot(comparison, (card) => card.unique === ['t', 'true'].includes(value));

const readArena: FieldReader = (comparison, value) => {
    const arena = nameStartingWith(['ground', 'space'], value);
    if (!arena) {
        return 'The arenas are ground (g) and space (s).';
    }
    const condition = isOrIsNot(comparison, (card) => card.arena === arena);
    // an event isn't "not in space"
    return typeof condition === 'string' ? condition : (card, printing) => !!card.arena && condition(card, printing);
};

const readCardNumber: FieldReader = (comparison, value) => (/^\d+$/.test(value)
    ? (_card, printing) => comparesNumbers[comparison](printing.number, Number(value))
    : 'A card number is a number, as in cn:95 set:sor.');

const readLegality: FieldReader = (comparison, value, library) => {
    if (['r', 'released'].includes(value)) {
        const released = library.sets.filter((set) => set.released).map((set) => set.code);
        return isOrIsNot(comparison, (card) => card.setCodes.some((printing) => released.includes(printing.set)));
    }
    const format = formatNames[value];
    if (!format) {
        return ['t', 'trilogy'].includes(value)
            ? unknownHere('which cards are legal in Trilogy')
            : 'The formats are premier (p), eternal (e), twinsuns (tw) and released (r).';
    }
    return isOrIsNot(comparison, (card) => card.legalIn.includes(format));
};

const readRarity: FieldReader = (comparison, value) => {
    const rarity = nameStartingWith(Object.keys(letterOfRarity), value);
    return rarity ? isOrIsNot(comparison, isRarity(rarity)) : 'The rarities are common (c), uncommon (u), rare (r), legendary (l) and special (s).';
};

const readSet: FieldReader = (comparison, value, library) => {
    const set = library.sets.find(({ code }) => code.toLowerCase() === value);
    if (!set) {
        return `There is no set “${value}” here. The sets are ${library.sets.map(({ code }) => code).join(', ')}.`;
    }
    // on SWUDB this adds the set's promos, which are the same cards
    return isOrIsNot(comparison === Comparison.LessOrEqual ? Comparison.Has : comparison, (_card, printing) => printing.set === set.code);
};

const readType: FieldReader = (comparison, value) => {
    const type = typeOfLetter[value] ?? nameStartingWith(typeNames, value);
    return type ? isOrIsNot(comparison, isType(type)) : 'The types are unit (u), event (e), upgrade (a), leader (l) and base (b).';
};

const readVariant: FieldReader = (comparison, value) => {
    const variant = variantOfLetter[value] ?? nameStartingWith(['normal', 'base', ...Object.keys(artFamilies)], value);
    if (!variant) {
        return 'The variants are normal (n), hyperspace (h), showcase (s), prestige (p) and organizedplay (op).';
    }
    const families = artFamilies[variant];
    if (families) {
        return isOrIsNot(comparison, (card) => card.arts.some((art) => families.includes(art.family)));
    }
    // every card has a normal printing, so "not normal" is having another
    return comparison === Comparison.NotEqual ? (card) => card.arts.length > 0 : isOrIsNot(comparison, () => true);
};

const leaveOut = (what: string): FieldReader => () => unknownHere(what);

/** Every search word, by each way to write it */
const fields: Record<string, FieldReader> = Object.fromEntries([
    ...Object.keys(numberFields).map((name): [string, FieldReader] => [name, readNumber(name)]),
    ...([
        [['a', 'ability'], readAbility],
        [['arena', 'l', 'lane'], readArena],
        [['artist'], leaveOut('who drew a card')],
        [['aspect', 'c', 'color', 'colour'], anyAspect],
        [['backaspect'], readAspects((card) => (card.type === 'leader' ? [card.backSideAspects ?? card.aspects] : []))],
        [['cardnumber', 'cn'], readCardNumber],
        [['frontaspect'], readAspects((card) => [card.aspects])],
        [['is'], readQuality(false)],
        [['isnot'], readQuality(true)],
        [['keyword', 'kw'], readKeyword],
        [['lang', 'language'], leaveOut('about languages')],
        [['legal'], readLegality],
        [['name'], readName],
        [['rarity'], readRarity],
        [['set'], readSet],
        [['stamp'], leaveOut('about foils and stamps')],
        [['t', 'type'], readType],
        [['ti', 'title'], readTitle],
        [['tr', 'trait', 'traits'], readTrait],
        [['u', 'unique'], readUnique],
        [['v', 'variant'], readVariant],
    ] as [string[], FieldReader][]).flatMap(([names, reader]) => names.map((name): [string, FieldReader] => [name, reader])),
]);

// ----------------Reading what was typed----------------//

const Patterns = {
    spaces: /\s*/y,
    or: /or(?=[\s()]|$)/y,
    opening: /\(/y,
    closing: /\)/y,

    /** `<>` is another way to write `!=`. The signs may have spaces around them; a colon is also just a colon. */
    field: /([a-z]+)(?:(:)|\s*(!=|<>|<=|>=|<|>|=)\s*)/y,
    phrase: /"([^"]*)"?/y,
    word: /[^\s()]+/y,
};

/**
 * Reads a search. Parts beside each other must all match, and `or` splits what is beside it into alternatives; parentheses
 * may be nested. Whatever makes no sense (yet, while it is being typed) is left out, with a notice unless it is unfinished.
 */
export const parseCardQuery = (text: string, library: ICardLibrary): ICardQuery => {
    const typed = foldText(text);
    const notices = new Set<string>();
    const plainWords: string[] = [];
    let position = 0;

    const peek = (pattern: RegExp): RegExpExecArray | null => {
        pattern.lastIndex = position;
        return pattern.exec(typed);
    };
    const take = (pattern: RegExp): RegExpExecArray | null => {
        const found = peek(pattern);
        position += found?.[0].length ?? 0;
        return found;
    };

    const plain = (words: string): Condition => {
        plainWords.push(words);
        return (card) => library.searchText.get(card.id)!.everything.includes(words);
    };
    const takePhrase = (): string | undefined => take(Patterns.phrase)?.[1].trim().replace(/\s+/g, ' ');

    const readPart = (): Condition | null => {
        const phrase = takePhrase();
        if (phrase !== undefined) {
            return phrase ? plain(phrase) : null;
        }

        const reader = fields[peek(Patterns.field)?.[1] ?? ''];
        if (!reader) {
            const word = take(Patterns.word)![0];
            const unknown = /^([a-z]+)[:=<>!]+[^:=<>!]/.exec(word);
            if (unknown) {
                notices.add(`“${unknown[1]}” isn't a search word, so “${word}” was looked up as text.`);
            }
            return plain(word);
        }

        const [, , colon, sign] = take(Patterns.field)!;
        const value = takePhrase() ?? take(Patterns.word)?.[0];
        if (!value) {
            return null;
        }
        const condition = reader((colon ?? sign).replace('<>', '!=') as Comparison, value, library);
        if (typeof condition === 'string') {
            notices.add(condition);
            return null;
        }
        return condition;
    };

    const readAlternatives = (): Condition | null => {
        const alternatives: Condition[][] = [[]];
        for (let isFirst = true; ; isFirst = false) {
            take(Patterns.spaces);
            if (position >= typed.length || peek(Patterns.closing)) {
                break;
            }
            // on its own it is a word being typed, such as "order"
            if (!isFirst && take(Patterns.or)) {
                alternatives.push([]);
                continue;
            }
            const condition = take(Patterns.opening) ? readGroup() : readPart();
            if (condition) {
                alternatives[alternatives.length - 1].push(condition);
            }
        }
        const asked = alternatives.filter((conditions) => conditions.length > 0);
        return asked.length > 0 ? (card, printing) => asked.some((conditions) => conditions.every((condition) => condition(card, printing))) : null;
    };
    const readGroup = (): Condition | null => {
        const condition = readAlternatives();
        take(Patterns.closing);
        return condition;
    };

    const conditions: Condition[] = [];
    while (position < typed.length) {
        const condition = readGroup();
        if (condition) {
            conditions.push(condition);
        }
    }

    return {
        matches: (card) => card.setCodes.some((printing) => conditions.every((condition) => condition(card, printing))),
        plainText: plainWords.join(' '),
        notices: [...notices],
    };
};
