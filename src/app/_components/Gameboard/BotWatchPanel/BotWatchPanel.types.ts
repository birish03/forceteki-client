import { BotDifficulty } from '@/app/_constants/constants';

/** The range of one setting the watcher may change, inclusive */
export interface IBotWatchRange {
    min: number;
    max: number;
}

/** A Hard bot's budget for each decision: it stops at whichever it reaches first */
export interface IBotThinkingBudget {
    maxTries: number;
    maxThinkMs: number;

    /** How many of its best tries it plays on through everyone else's next action: 0 for none */
    lookAhead: number;
}

/** One seat of a watched game of bots */
export interface IBotWatchSeat {

    /** The seat's id in the state (`player-1`) */
    seatId: string;

    /** The bot's own name: the game log names it by seat */
    name: string;
    strategy: BotDifficulty;
}

/**
 * What the server tells the person watching a development game of bots about them, in their game state as `botWatch`
 * (forceteki's `BotWatch.ts`)
 */
export interface IBotWatchState {
    paused: boolean;
    moveDelayMs: number;

    /** Null when no bot thinks (no Hard bot) */
    thinkingBudget: IBotThinkingBudget | null;

    /** The seat of the bot thinking about its move now, if one is */
    thinkingSeat: string | null;
    seats: IBotWatchSeat[];
    limits: {
        moveDelayMs: IBotWatchRange;
        maxThinkMs: IBotWatchRange;
        maxTries: IBotWatchRange;
        lookAhead: IBotWatchRange;
    };
}

/** A change to how the bots play, as the `setBotWatch` lobby command sends it: each field optional */
export interface IBotWatchChange {
    paused?: boolean;
    moveDelayMs?: number;
    maxThinkMs?: number;
    maxTries?: number;
    lookAhead?: number;
}
