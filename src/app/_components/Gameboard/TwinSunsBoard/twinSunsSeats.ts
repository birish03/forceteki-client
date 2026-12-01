/* eslint-disable @typescript-eslint/no-explicit-any */

/** Where a player sits at the Twin Suns table, as the connected player sees it. */
export enum SeatPosition {
    BottomLeft = 'bottomLeft',
    TopLeft = 'topLeft',
    TopRight = 'topRight',
    BottomRight = 'bottomRight',
}

/** Seats clockwise from the connected player (bottom left), so turns go round the table in turn order. */
export const SeatsInTurnOrder = [SeatPosition.BottomLeft, SeatPosition.TopLeft, SeatPosition.TopRight, SeatPosition.BottomRight];

export const isTopSeat = (position: SeatPosition) => position === SeatPosition.TopLeft || position === SeatPosition.TopRight;
export const isLeftSeat = (position: SeatPosition) => position === SeatPosition.TopLeft || position === SeatPosition.BottomLeft;

export enum ClaimCounter {
    Initiative = 'Initiative',
    Plan = 'Plan',
    Blast = 'Blast',
}

/** The counters a player holds (Twin Suns, CR 12.5). */
export const heldCounters = (player: any): ClaimCounter[] => [
    player?.hasInitiative ? ClaimCounter.Initiative : null,
    player?.hasClaimedPlan ? ClaimCounter.Plan : null,
    player?.hasClaimedBlast ? ClaimCounter.Blast : null,
].filter((counter): counter is ClaimCounter => !!counter);

/** The counters nobody holds: Plan and Blast before they are claimed each round, and the initiative after its holder is eliminated (CR 11.3.4). */
export const unclaimedCounters = (gameState: any): ClaimCounter[] => {
    const players: any[] = Object.values(gameState?.players ?? {});
    const held = new Set(players.flatMap(heldCounters));
    return Object.values(ClaimCounter).filter((counter) => !held.has(counter));
};
