import { buildCardLibrary, type ICardLibrary, type ILibraryCard, LibraryFormat } from '@/app/_utils/deckBuilder/cardLibrary';

/** A card with what a test says about it, numbered in a small made-up set */
const card = (number: number, fields: Partial<ILibraryCard> & Pick<ILibraryCard, 'title'>): ILibraryCard => ({
    id: `card-${number}`,
    type: 'unit',
    aspects: [],
    traits: [],
    keywords: [],
    unique: false,
    text: '',
    setId: { set: 'SOR', number },
    setCodes: [{ set: 'SOR', number }],
    legalIn: [LibraryFormat.Eternal, LibraryFormat.TwinSuns],
    arts: [],
    ...fields,
});

/** A few cards that between them have everything the deck builder treats differently */
export const testLibrary = (): ICardLibrary => buildCardLibrary({
    minDeckSize: 80,
    maxCardCopies: 1,
    artRoot: '/card-art/v1',
    sets: [{ code: 'SOR', released: true }, { code: 'SHD', released: true }],
    cards: [
        card(1, { id: 'hero', title: 'Luke Skywalker', subtitle: 'Faithful Friend', type: 'leader', aspects: ['vigilance', 'heroism'], cost: 6 }),
        card(2, { id: 'hero2', title: 'Leia Organa', type: 'leader', aspects: ['command', 'heroism'], cost: 5 }),
        card(3, { id: 'villain', title: 'Darth Vader', type: 'leader', aspects: ['aggression', 'villainy'], cost: 7 }),
        card(4, { id: 'base', title: 'Security Complex', type: 'base', aspects: ['vigilance'] }),
        card(5, { id: 'bigBase', title: 'Data Vault', type: 'base', aspects: ['command'], deckSizeModifier: 10 }),
        card(6, { id: 'chirrut', title: 'Chirrut Îmwe', aspects: ['heroism'], cost: 2, power: 2, hp: 3, arena: 'ground', traits: ['force'] }),
        card(7, { id: 'double', title: 'Obi-Wan Kenobi', aspects: ['vigilance', 'vigilance'], cost: 6, power: 4, hp: 6, arena: 'ground', arts: [{ id: '777', family: 'hyperspace', variantType: 'Hyperspace' }] }),
        card(8, { id: 'event', title: 'Open Fire', type: 'event', aspects: ['aggression'], cost: 3, text: 'Deal 4 damage to a unit.' }),
        // printed again in a later set
        card(9, { id: 'reprint', title: 'Wampa', aspects: [], cost: 4, power: 4, hp: 5, arena: 'ground', setId: { set: 'SHD', number: 3 }, setCodes: [{ set: 'SOR', number: 9 }, { set: 'SHD', number: 3 }] }),
        card(10, { id: 'swarm', title: 'Swarming Vulture Droid', aspects: ['command'], cost: 1, power: 1, hp: 1, arena: 'space', maxCopies: 15 }),
    ],
});
