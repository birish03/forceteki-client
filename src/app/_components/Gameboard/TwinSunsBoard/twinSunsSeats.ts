/* eslint-disable @typescript-eslint/no-explicit-any */
import { CardScaleVariable } from '@/app/_components/_sharedcomponents/Cards/cardScale';

/** Where a player sits at the Twin Suns table, as the connected player sees it. */
export enum SeatPosition {
    BottomLeft = 'bottomLeft',
    TopLeft = 'topLeft',
    TopRight = 'topRight',
    BottomRight = 'bottomRight',
    // the whole bottom row: the connected player's seat at a three-player table, where nobody sits bottom right
    Bottom = 'bottom',
}

/** Seats clockwise from the connected player (bottom left), so turns go round the table in turn order. */
export const SeatsInTurnOrder = [SeatPosition.BottomLeft, SeatPosition.TopLeft, SeatPosition.TopRight, SeatPosition.BottomRight];

/** The seat of each of `playerCount` players in turn order from the connected player: with three, theirs is the whole bottom row */
export const seatPositionsFor = (playerCount: number): SeatPosition[] =>
    (playerCount === 3 ? [SeatPosition.Bottom, SeatPosition.TopLeft, SeatPosition.TopRight] : SeatsInTurnOrder.slice(0, playerCount));

export const isTopSeat = (position: SeatPosition) => position === SeatPosition.TopLeft || position === SeatPosition.TopRight;
export const isLeftSeat = (position: SeatPosition) => position === SeatPosition.TopLeft || position === SeatPosition.BottomLeft;
export const isFullWidthSeat = (position: SeatPosition) => position === SeatPosition.Bottom;

export enum ClaimCounter {
    Initiative = 'Initiative',
    Plan = 'Plan',
    Blast = 'Blast',
    // added by a private lobby's house rules
    Credit = 'Credit',
    Restore = 'Restore',
}

/** The counters a game has: Initiative, Plan and Blast, and Credit and Restore when the house rules add them (each on its own) */
export const countersInGame = (gameState: any): ClaimCounter[] => [
    ClaimCounter.Initiative,
    ClaimCounter.Plan,
    ClaimCounter.Blast,
    ...(gameState?.houseRules?.creditCounter ? [ClaimCounter.Credit] : []),
    ...(gameState?.houseRules?.restoreCounter ? [ClaimCounter.Restore] : []),
];

/** The counters a player holds (Twin Suns, CR 12.5). */
export const heldCounters = (player: any): ClaimCounter[] => [
    player?.hasInitiative ? ClaimCounter.Initiative : null,
    player?.hasClaimedPlan ? ClaimCounter.Plan : null,
    player?.hasClaimedBlast ? ClaimCounter.Blast : null,
    player?.hasClaimedCredit ? ClaimCounter.Credit : null,
    player?.hasClaimedRestore ? ClaimCounter.Restore : null,
].filter((counter): counter is ClaimCounter => !!counter);

/** The counters nobody holds: the others before they are claimed each round, and the initiative after its holder is eliminated (CR 11.3.4). */
export const unclaimedCounters = (gameState: any): ClaimCounter[] => {
    const players: any[] = Object.values(gameState?.players ?? {});
    const held = new Set(players.flatMap(heldCounters));
    return countersInGame(gameState).filter((counter) => !held.has(counter));
};

/**
 * On a unit's wrapper at the table: the unit's numbers and labels sized to the unit rather than the window (cardScale.ts),
 * in container query units of the wrapper. At the largest unit size they match the 1v1 board.
 */
export const unitCardScale = {
    containerType: 'inline-size',
    [CardScaleVariable.Stat]: 'clamp(0.5rem, 22cqw, 1.6rem)',
    [CardScaleVariable.Badge]: 'clamp(0.4rem, 12cqw, 0.96rem)',
    [CardScaleVariable.Label]: 'clamp(5px, 8.5cqw, 12px)',
};

/** The same for a leader or base card: the base's damage counter and the names of captured cards */
export const leaderBaseCardScale = {
    containerType: 'inline-size',
    [CardScaleVariable.CounterUnit]: 'clamp(0.4rem, 8cqw, 1rem)',
    [CardScaleVariable.Label]: 'clamp(5px, 6cqw, 12px)',
};
