/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Every game state the socket receives, one at a time, in the order received, for what must see each one: the board
 * renders only the latest, and two states received close together can be rendered as one, but each carries its own
 * animation records (only the records new since the one before). `Game.context` publishes each state before it
 * becomes the game state; a listener must not throw, and must not change the state it is given.
 */
type GameStateListener = (gameState: any) => void;

const listeners = new Set<GameStateListener>();

/** Calls `listener` with every game state received from now on; returns what stops it */
export const subscribeToGameStates = (listener: GameStateListener): (() => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/** Gives a game state the socket received to every listener */
export const publishGameState = (gameState: any): void => {
    for (const listener of Array.from(listeners)) {
        try {
            listener(gameState);
        } catch (error) {
            console.error('A game state listener failed', error);
        }
    }
};
