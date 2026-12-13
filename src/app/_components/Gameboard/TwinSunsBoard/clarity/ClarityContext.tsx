import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { subscribeToGameStates } from '@/app/_utils/gameStateFeed';
import { clarityEnabled } from './clarityConfig';
import { useClarityPreferences } from './clarityPreferences';
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { ClarityStore, emptyClaritySnapshot, IClarityPick, IClarityPop, IClaritySnapshot } from './ClarityStore';

const ClarityContext = createContext<ClarityStore | null>(null);

const noSubscription = () => () => undefined;
const emptySnapshot = () => emptyClaritySnapshot;

/**
 * Clarity at the Twin Suns table: reads each game state as it arrives, for the cards and arrows of the board inside it
 * to show what happens (the slow mode's picks, numbers, marks and steps, and the player's own arrows). Nothing is shown
 * with the clarity kill switch on, or where the game's states carry nothing for it.
 */
export const ClarityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [store] = useState(() => (clarityEnabled ? new ClarityStore() : null));
    const [preferences] = useClarityPreferences();

    useEffect(() => {
        store?.setArrowsEnabled(preferences.arrows);
    }, [store, preferences.arrows]);

    useEffect(() => {
        if (!store) {
            return undefined;
        }
        const unsubscribe = subscribeToGameStates((gameState) => store.receive(gameState));
        return () => {
            unsubscribe();
            store.dispose();
        };
    }, [store]);

    return <ClarityContext.Provider value={store}>{children}</ClarityContext.Provider>;
};

/** What the board draws over its cards now */
export const useClaritySnapshot = (): IClaritySnapshot => {
    const store = useContext(ClarityContext);
    return useSyncExternalStore(store?.subscribe ?? noSubscription, store?.getSnapshot ?? emptySnapshot, emptySnapshot);
};

/** What is drawn over one card: a bot's pick of it, the mark of the latest action, and the numbers floating up from it */
export interface IClarityOfCard {
    pick: IClarityPick | undefined;
    mark: string | undefined;
    pops: readonly IClarityPop[];
}

const noPops: readonly IClarityPop[] = [];

export const useClarityOfCard = (uuid: string | undefined): IClarityOfCard => {
    const snapshot = useClaritySnapshot();
    return {
        pick: uuid ? snapshot.picks.get(uuid) : undefined,
        mark: uuid ? snapshot.marks.get(uuid) : undefined,
        pops: uuid ? snapshot.pops.get(uuid) ?? noPops : noPops,
    };
};

/**
 * Token stacks (`stackUnits`) with each token the slow mode draws on (a bot's pick, a mark, a number) taken out of its
 * stack and drawn on its own just after it, as a token that differs in anything else a player can see is.
 */
export const splitStacksForClarity = (snapshot: IClaritySnapshot, groups: ICardData[][]): ICardData[][] => {
    const standsOut = (card: ICardData) => snapshot.picks.has(card.uuid) || snapshot.marks.has(card.uuid) || snapshot.pops.has(card.uuid);
    return groups.flatMap((group) => {
        if (group.length === 1) {
            return [group];
        }
        const stacked = group.filter((card) => !standsOut(card));
        return [...(stacked.length > 0 ? [stacked] : []), ...group.filter(standsOut).map((card) => [card])];
    });
};

/**
 * A card as the board draws it: with the damage not shown yet held back (in order), and for a defeated unit still drawn,
 * the damage it was defeated with. The card itself when there is nothing to hold back.
 */
export const withShownDamage = (snapshot: IClaritySnapshot, card: ICardData, isGhost = false): ICardData => {
    const pending = snapshot.pendingDamage.get(card.uuid) ?? 0;
    const damage = isGhost ? snapshot.ghostDamage.get(card.uuid) ?? Number(card.damage ?? 0) : Number(card.damage ?? 0);
    const shown = Math.max(0, damage - pending);
    return shown === Number(card.damage ?? 0) ? card : { ...card, damage: shown };
};
