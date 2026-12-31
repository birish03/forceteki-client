import type { StoredDeck } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { DeckSource } from '@/app/_utils/deckTypes';
import { syncDecksAsync } from './deckSync';
import { completeBuilderDecksAsync, loadBuilderDecks } from './draftStorage';

/**
 * The deck builder's finished decks as the lobby forms list saved decks. Where other saved decks have a link to a deck site,
 * these have their decklist itself, which the forms take in a link's place.
 */
const IdPrefix = 'builder:';
const ChosenEvent = 'deckToPlayChosen';

export const listPlayableDecks = (): StoredDeck[] => loadBuilderDecks().flatMap(({ id, name, isReady, decklist }) => {
    const { leader, base } = decklist;
    return isReady && leader && base
        ? [{ deckID: IdPrefix + id, deckLinkID: IdPrefix + id, name, leader, base, favourite: false, source: DeckSource.NotSupported, deckLink: JSON.stringify(decklist) }]
        : [];
});

/** Brings the player's decks up to date before they are listed. Without the server, the list is what this browser has. */
export const refreshPlayableDecksAsync = async (): Promise<void> => {
    try {
        await completeBuilderDecksAsync();
        await syncDecksAsync();
    } catch (error) {
        console.error('Could not bring the deck list up to date', error);
    }
};

/** Has the lobby forms start with this deck, now and until another is chosen. Whether it was kept. */
export const chooseDeckToPlay = (deckId: string): boolean => {
    try {
        localStorage.setItem('useSavedDecks', 'true');
        localStorage.setItem('selectedSavedDeck', IdPrefix + deckId);
    } catch {
        return false;
    }
    window.dispatchEvent(new CustomEvent(ChosenEvent, { detail: IdPrefix + deckId }));
    return true;
};

/** Calls back with the id a form lists a deck by, when it is chosen on the same page */
export const onDeckToPlayChosen = (listener: (listedId: string) => void): (() => void) => {
    const onChosen = (event: Event) => listener((event as CustomEvent<string>).detail);
    window.addEventListener(ChosenEvent, onChosen);
    return () => window.removeEventListener(ChosenEvent, onChosen);
};
