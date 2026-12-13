import { useGame } from '@/app/_contexts/Game.context';
import { usePopup } from '@/app/_contexts/Popup.context';
import { PopupSource } from '@/app/_components/_sharedcomponents/Popup/Popup.types';

/** A pile of a player's cards that a popup can list */
export type ViewablePile = 'discard' | 'hand' | 'credits';

/**
 * Opens or closes the popup listing one of a player's piles: their discard pile, their Credit tokens (to choose one, when
 * an ability can defeat any player's), or in 2v2 Twin Suns a teammate's hand, which the server sends face up to their
 * teammate. A popup the server opened for a prompt (to choose a card from the pile) is left alone.
 */
export const usePilePopup = (playerId: string, pile: ViewablePile) => {
    const { gameState, connectedPlayer } = useGame();
    const { togglePopup, popups } = usePopup();

    return () => {
        const existingPopup = popups.find((popup) => popup.uuid === `${playerId}-${pile}`);
        if (existingPopup && existingPopup.source === PopupSource.PromptState) {
            // TODO: allow game prompt to be toggled
            return;
        }

        // with several opponents (Twin Suns) each is named
        const isMultiplayer = Object.keys(gameState?.players ?? {}).length > 2;
        const playerName = connectedPlayer === playerId ? 'Your'
            : isMultiplayer ? `${gameState?.players[playerId]?.user?.username}'s` : 'Your Opponent\'s';
        togglePopup('pile', {
            uuid: `${playerId}-${pile}`,
            title: `${playerName} ${pile}`,
            cards: gameState?.players[playerId]?.cardPiles[pile],
            source: PopupSource.User,
            buttons: null
        });
    };
};

/** Opens or closes the popup listing a player's discard pile (see {@link usePilePopup}) */
export const useDiscardPilePopup = (playerId: string) => usePilePopup(playerId, 'discard');
