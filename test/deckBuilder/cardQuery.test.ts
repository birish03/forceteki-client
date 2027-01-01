import { describe, expect, it } from 'vitest';
import { buildCardLibrary, type ILibraryCard, LibraryFormat } from '@/app/_utils/deckBuilder/cardLibrary';
import { parseCardQuery } from '@/app/_utils/deckBuilder/cardQuery';

const card = (title: string, number: number, fields: Partial<ILibraryCard> = {}): ILibraryCard => ({
    id: title,
    title,
    type: 'unit',
    aspects: [],
    traits: [],
    keywords: [],
    unique: false,
    text: '',
    setId: { set: 'SOR', number },
    setCodes: [{ set: 'SOR', number, rarity: 'C' }],
    legalIn: [LibraryFormat.TwinSuns],
    arts: [],
    ...fields,
});

const sentinelReminder = '(Enemy units in this arena must attack a Sentinel when they attack you.)';

const library = buildCardLibrary({
    minDeckSize: 80,
    maxCardCopies: 1,
    artRoot: '/card-art/v1',
    sets: [{ code: 'SOR', released: true }, { code: 'JTL', released: true }, { code: 'SKY', released: false }],
    cards: [
        card('Marine', 95, { aspects: ['command', 'heroism'], cost: 2, power: 3, hp: 3, arena: 'ground', traits: ['rebel', 'trooper'], legalIn: [LibraryFormat.Premier, LibraryFormat.Eternal, LibraryFormat.TwinSuns] }),
        card('Guard', 2, { aspects: ['vigilance', 'vigilance'], cost: 4, power: 2, hp: 6, arena: 'ground', keywords: ['grit', 'sentinel'], text: `Grit\nSentinel ${sentinelReminder}` }),
        card('Veteran', 3, { aspects: ['vigilance'], cost: 3, power: 3, hp: 4, arena: 'ground', keywords: ['sentinel'], text: `While this unit is undamaged, it gains Sentinel. ${sentinelReminder}` }),
        card('Officer', 4, { aspects: ['villainy'], cost: 3, power: 2, hp: 2, arena: 'ground', keywords: ['sentinel'], text: 'When Played: Give another unit Sentinel for this phase.' }),
        card('Scout', 5, { cost: 1, power: 1, hp: 1, arena: 'space', keywords: ['saboteur'], text: 'Saboteur (When this unit attacks, ignore Sentinel.)' }),
        // a unit of 4/2 that gives +1/+3 as an upgrade
        card('Pilot', 6, {
            subtitle: 'Ace of the Fleet',
            aspects: ['aggression', 'heroism'], cost: 3, power: 4, hp: 2, upgradePower: 1, upgradeHp: 3, arena: 'ground', unique: true,
            setCodes: [{ set: 'JTL', number: 95, rarity: 'L' }, { set: 'SOR', number: 6, rarity: 'R' }],
            arts: [{ id: '1', family: 'weeklyPlay', variantType: 'Weekly Play' }],
        }),
        card('Blade', 7, { type: 'upgrade', aspects: ['vigilance', 'heroism'], cost: 2, power: 2, hp: 1, upgradePower: 2, upgradeHp: 1, traits: ['lightsaber'] }),
        card('Strike', 8, { type: 'event', aspects: ['aggression', 'villainy'], cost: 1, text: 'Deal 2 damage to a unit.\nDraw a card.' }),
        card('Preview', 9, { type: 'event', cost: 5, text: 'Draw 2 cards or discard a card.', setCodes: [{ set: 'SKY', number: 9 }] }),
        card('Chancellor', 10, {
            type: 'leader', subtitle: 'Playing Both Sides', backSideTitle: 'Darth Hidden', aspects: ['cunning', 'heroism'], backSideAspects: ['cunning', 'villainy'], cost: 5, power: 3, hp: 5, arena: 'ground', unique: true,
            arts: [{ id: '2', family: 'showcase', variantType: 'Showcase' }], text: 'Action [Exhaust]: Draw a card.',
        }),
        card('Base', 11, { type: 'base', aspects: ['vigilance'], hp: 30 }),
    ],
});

const find = (text: string): string[] => {
    const query = parseCardQuery(text, library);
    return library.cards.filter(query.matches).map((found) => found.title);
};
const noticesOf = (text: string): string[] => parseCardQuery(text, library).notices;
const everything = library.cards.map((found) => found.title);

describe('Putting a search together', () => {
    it('finds plain words anywhere on the card, and quoted words together', () => {
        expect(find('draw card')).toEqual(['Strike', 'Preview', 'Chancellor']);
        expect(find('"draw a card"')).toEqual(['Strike', 'Chancellor']);
        expect(find('“Draw  a card”')).toEqual(['Strike', 'Chancellor']);
        expect(parseCardQuery('ace t:unit pilot', library).plainText).toBe('ace pilot');
    });

    it('wants every part, or either side of an "or", with parentheses inside each other', () => {
        expect(find('c:r t:event')).toEqual(['Strike']);
        expect(find('c:r or c:k cost>=3')).toEqual(['Officer', 'Pilot', 'Strike', 'Chancellor']);
        expect(find('(c:r or c:k) cost>=3')).toEqual(['Officer', 'Pilot', 'Chancellor']);
        expect(find('((c:r or c:k) (t:e or t:a)) or t:b')).toEqual(['Strike', 'Base']);
    });

    it('doesn\'t lose the cards while a search is being typed', () => {
        for (const unfinished of ['', 'cost', 'cost<', 'cost<=', 'c:', '(', '()', '"', ')']) {
            expect(noticesOf(unfinished), unfinished).toEqual([]);
        }
        expect(find('cost<=')).toEqual(everything);
        expect(find('c:r or')).toEqual(find('c:r'));
        expect(find('c:r or cost<')).toEqual(find('c:r'));
        expect(find('(c:r')).toEqual(find('c:r'));
        // the word, as nothing stands before it
        expect(find('or')).toEqual(everything.filter((title) => /or/i.test(library.searchText.get(title)!.everything)));
    });

    it('says what it left out, and keeps the rest of the search', () => {
        expect(find('artist:someone t:event')).toEqual(['Strike', 'Preview']);
        expect(noticesOf('artist:someone t:event')).toHaveLength(1);
        for (const wrong of ['cost:many', 'c:v', 'set:abc', 't:planet', 'is:foil', 'is:nice', 'legal:trilogy', 'name<luke', 'rarity:x', 'kw:nothing', 'v:x', 'l:x', 'cn:x', 'lang:de']) {
            expect(noticesOf(wrong), wrong).toHaveLength(1);
            expect(find(wrong), wrong).toEqual(everything);
        }
        expect(find('colr:red')).toEqual([]);
        expect(noticesOf('colr:red')[0]).toContain('isn\'t a search word');
        // printed on cards, so not a mistake
        expect(noticesOf('when played: give')).toEqual([]);
    });
});

describe('Searching by aspect', () => {
    it('reads names, their first letters, colours and letters', () => {
        for (const vigilance of ['aspect:vigilance', 'c:vig', 'color:blue', 'colour:b', 'C:B']) {
            expect(find(vigilance), vigilance).toEqual(['Guard', 'Veteran', 'Blade', 'Base']);
        }
        expect(find('c:black')).toEqual(find('c:k'));
        expect(find('c:bw')).toEqual(['Blade']);
    });

    it('compares as SWUDB does', () => {
        expect(find('c:bb')).toEqual(['Guard']);
        expect(find('c=b')).toEqual(['Veteran', 'Base']);
        expect(find('c>b')).toEqual(['Guard', 'Blade']);
        expect(find('c<=bw')).toEqual(['Guard', 'Veteran', 'Scout', 'Blade', 'Preview', 'Base']);
        expect(find('c<bw')).toEqual(['Veteran', 'Scout', 'Preview', 'Base']);
        expect(find('c!=bw')).toEqual(['Officer', 'Scout', 'Strike', 'Preview', 'Chancellor']);
    });

    it('knows both sides of a leader that flips', () => {
        expect(find('c:yk')).toEqual(['Chancellor']);
        expect(find('c:yw')).toEqual(['Chancellor']);
        expect(find('frontaspect:k')).not.toContain('Chancellor');
        expect(find('backaspect:k')).toEqual(['Chancellor']);
        expect(find('name:"darth hidden"')).toEqual(['Chancellor']);
    });
});

describe('Searching by number', () => {
    it('compares with a number, also with spaces, and leaves out cards without it', () => {
        expect(find('cost<=1')).toEqual(['Scout', 'Strike']);
        expect(find('r = 2')).toEqual(['Marine', 'Blade']);
        expect(find('cost!=3')).not.toContain('Base');
        expect(find('cost<>3')).toEqual(find('cost!=3'));
    });

    it('takes a Pilot as a unit and as an upgrade, without mixing the two', () => {
        expect(find('power=1')).toEqual(['Scout', 'Pilot']);
        expect(find('poweronly=1')).toEqual(['Scout']);
        expect(find('powerbonus>=1')).toEqual(['Pilot', 'Blade']);
        expect(find('hponly=1')).toEqual(['Scout']);
        expect(find('hp<power')).toEqual(['Pilot', 'Blade']);
        // 4/2 or 1/3, never 1/2 or 4/3
        expect(find('hp=power')).toEqual(['Marine', 'Officer', 'Scout']);
        expect(find('cost<power')).toEqual(['Marine', 'Pilot']);
    });
});

describe('Searching by what is printed', () => {
    it('tells a keyword a card always has from one it can gain, and from one it gives or only explains', () => {
        expect(find('kw:sentinel')).toEqual(['Guard', 'Veteran']);
        expect(find('kw=sentinel')).toEqual(['Guard']);
        expect(find('keyword!=sentinel')).toContain('Officer');
        expect(find('kw:sab')).toEqual(['Scout']);
    });

    it('searches abilities without reminder text', () => {
        expect(find('a:sentinel')).toEqual(['Guard', 'Veteran', 'Officer']);
        expect(find('ability:"to a unit. draw"')).toEqual(['Strike']);
    });

    it('knows names, titles, types, traits and arenas', () => {
        expect(find('name:ace')).toEqual([]);
        expect(find('ti:"ace of"')).toEqual(['Pilot']);
        expect(find('t:a')).toEqual(['Blade']);
        expect(find('type!=u')).toEqual(['Blade', 'Strike', 'Preview', 'Chancellor', 'Base']);
        expect(find('tr:troop')).toEqual(['Marine']);
        expect(find('l:s')).toEqual(['Scout']);
        expect(find('arena!=space t:e')).toEqual([]);
        expect(find('u:t')).toEqual(['Pilot', 'Chancellor']);
        expect(find('unique!=true t:a')).toEqual(['Blade']);
    });

    it('knows is and isnot', () => {
        expect(find('is:double')).toEqual(['Guard']);
        expect(find('is:vanilla is:unit')).toEqual(['Marine', 'Pilot']);
        expect(find('isnot:maindeck')).toEqual(['Chancellor', 'Base']);
        expect(find('is:legendary')).toEqual(['Pilot']);
    });
});

describe('Searching by printing', () => {
    it('wants set, number and rarity of the same printing', () => {
        expect(find('cn:95')).toEqual(['Marine', 'Pilot']);
        expect(find('cn:95 set:sor')).toEqual(['Marine']);
        expect(find('set:sor rarity:l')).toEqual([]);
        expect(find('set<=jtl rarity:legendary')).toEqual(['Pilot']);
        expect(find('set!=sor')).toEqual(['Pilot', 'Preview']);
    });

    it('knows formats and alternate arts', () => {
        expect(find('legal:p')).toEqual(['Marine']);
        expect(find('legal=twinsuns')).toEqual(everything);
        expect(find('legal!=released')).toEqual(['Preview']);
        expect(find('v:op')).toEqual(['Pilot']);
        expect(find('variant:showcase')).toEqual(['Chancellor']);
        expect(find('v!=normal')).toEqual(['Pilot', 'Chancellor']);
        expect(find('v:n')).toEqual(everything);
    });
});
