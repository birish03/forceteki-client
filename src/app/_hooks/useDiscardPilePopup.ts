import { useGame } from '@/app/_contexts/Game.context';
import { usePopup } from '@/app/_contexts/Popup.context';
import { PopupSource } from '@/app/_components/_sharedcomponents/Popup/Popup.types';

/**
 * Opens or closes the popup listing a player's discard pile. A popup the server opened for a prompt (to choose a card
 * from the pile) is left alone.
 */
export const useDiscardPilePopup = (playerId: string) => {
    const { gameState, connectedPlayer } = useGame();
    const { togglePopup, popups } = usePopup();

    return () => {
        const existingPopup = popups.find((popup) => popup.uuid === `${playerId}-discard`);
        if (existingPopup && existingPopup.source === PopupSource.PromptState) {
            // TODO: allow game prompt to be toggled
            return;
        }

        // with several opponents (Twin Suns) each is named
        const isMultiplayer = Object.keys(gameState?.players ?? {}).length > 2;
        const playerName = connectedPlayer === playerId ? 'Your'
            : isMultiplayer ? `${gameState?.players[playerId]?.user?.username}'s` : 'Your Opponent\'s';
        togglePopup('pile', {
            uuid: `${playerId}-discard`,
            title: `${playerName} discard`,
            cards: gameState?.players[playerId]?.cardPiles['discard'],
            source: PopupSource.User,
            buttons: null
        });
    };
};
