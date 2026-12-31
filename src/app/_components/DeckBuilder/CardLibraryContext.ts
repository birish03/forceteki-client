import { createContext, useContext } from 'react';
import type { ICardLibrary } from '@/app/_utils/deckBuilder/cardLibrary';

const CardLibraryContext = createContext<ICardLibrary | null>(null);

export const CardLibraryProvider = CardLibraryContext.Provider;

export const useCardLibrary = (): ICardLibrary => {
    const library = useContext(CardLibraryContext);
    if (!library) {
        throw new Error('useCardLibrary must be used within the deck builder');
    }
    return library;
};
