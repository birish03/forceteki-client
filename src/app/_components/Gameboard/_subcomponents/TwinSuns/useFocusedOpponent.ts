/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';

/**
 * Twin Suns: which opponent's arenas the board shows. The player can pick one by clicking their panel; when an
 * opponent's turn starts the board shows that opponent, so the player sees what they do. An eliminated opponent has
 * nothing left in play, so the board moves on to the next opponent still in the game.
 *
 * Returns the opponent shown and a setter for the player's choice.
 */
export const useFocusedOpponent = (gameState: any, opponentIds: string[]): [string, (opponentId: string) => void] => {
    const [chosenOpponentId, setChosenOpponentId] = useState<string | null>(null);

    const activeOpponentId = opponentIds.find((id) => gameState?.players[id]?.isActionPhaseActivePlayer === true) ?? null;
    useEffect(() => {
        if (activeOpponentId) {
            setChosenOpponentId(activeOpponentId);
        }
    }, [activeOpponentId]);

    const isInGame = (id: string) => !!gameState?.players[id] && !gameState.players[id].isEliminated;
    const focusedOpponentId = chosenOpponentId && opponentIds.includes(chosenOpponentId) && isInGame(chosenOpponentId)
        ? chosenOpponentId
        : opponentIds.find(isInGame) ?? opponentIds[0] ?? '';

    return [focusedOpponentId, setChosenOpponentId];
};
