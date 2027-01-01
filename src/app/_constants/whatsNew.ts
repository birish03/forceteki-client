export interface IWhatsNewEntry {

    /** The day it was added, as YYYY-MM-DD */
    date: string;
    title: string;
    text: string;

    /** Where to try it, if it has a page of its own */
    link?: { href: string; label: string };
}

/** What was added to a self-hosted server lately, for its home page: the newest first */
export const whatsNew: IWhatsNewEntry[] = [
    {
        date: '2026-12-31',
        title: 'Search like on SWUDB',
        text: 'The deck builder now takes searches such as c:red cost<=3 or kw:sentinel t:unit. Press the question mark beside the search box for the rest.',
        link: { href: '/DeckBuilder', label: 'Try it' },
    },
    {
        date: '2026-12-31',
        title: '300 cards fixed',
        text: 'Every card was checked for games of three and four. When Cad Bane has an opponent choose one of their units, for example, they now see only their own.',
    },
    {
        date: '2026-12-31',
        title: 'Your decks on any device',
        text: 'Make a profile with a name and three cards. Your decks are saved in it, piles and all, and you can take a copy of a friend\'s deck.',
    },
    {
        date: '2026-12-31',
        title: 'Deck builder',
        text: 'Flip through binders, pull cards onto a table and sort them into piles. Cards you may want later go in the drawer.',
        link: { href: '/DeckBuilder', label: 'Build a deck' },
    },
    {
        date: '2026-12-30',
        title: 'Sealed and Draft with friends',
        text: 'Send a link to fill the table, choose how many play, and settle it in Swiss rounds or a bracket.',
        link: { href: '/limited', label: 'Open packs' },
    },
    {
        date: '2026-12-29',
        title: 'Sealed and Draft against bots',
        text: 'Open six packs or draft with bots, build a deck of 30, and play it.',
    },
    {
        date: '2026-12-14',
        title: 'Move now',
        text: 'When a bot takes too long to think, press Move now and it plays the best move it has found.',
    },
    {
        date: '2026-12-12',
        title: 'Slow mode',
        text: 'The host can slow the bots down in the lobby, to follow what they play.',
    },
];
