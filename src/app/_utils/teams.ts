/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * 2v2 Twin Suns: the game state's `teams` lists each team's player ids, and is absent in a game without teams. Teammates
 * sit across from each other, are never opponents, and see each other's hands.
 */

/** The players on `playerId`'s team, themselves included, or just them in a game without teams */
export const teamOf = (gameState: any, playerId: string): string[] =>
    (gameState?.teams as string[][] | undefined)?.find((team) => team.includes(playerId)) ?? [playerId];

/** Whether two different players are teammates (always false in a game without teams) */
export const areTeammates = (gameState: any, playerId: string, otherPlayerId: string): boolean =>
    playerId !== otherPlayerId && teamOf(gameState, playerId).includes(otherPlayerId);

/** Whether `playerId` is on the side of the player the table is seen from: that player, or in 2v2 their teammate */
export const isOnSideOf = (gameState: any, viewerId: string, playerId: string): boolean =>
    playerId === viewerId || areTeammates(gameState, viewerId, playerId);

/** The colour of `playerId`'s side, as the player the table is seen from sees it: blue for their own side, red for the other */
export const sideColorOf = (gameState: any, viewerId: string, playerId: string): string =>
    isOnSideOf(gameState, viewerId, playerId) ? 'var(--initiative-blue)' : 'var(--initiative-red)';

/** The number of `playerId`'s team, 1 or 2, as the lobby named it, or null in a game without teams */
export const teamNumberOf = (gameState: any, playerId: string): number | null => {
    const index = (gameState?.teams as string[][] | undefined)?.findIndex((team) => team.includes(playerId)) ?? -1;
    return index >= 0 ? index + 1 : null;
};

/** Whether the winners, by name as the game state lists them, are exactly one team of a 2v2 game */
export const winnersAreOneTeam = (gameState: any, winnerNames: string[]): boolean => {
    const teams = gameState?.teams as string[][] | undefined;
    if (!teams) {
        return false;
    }
    const nameOf = (playerId: string) => gameState.players?.[playerId]?.name;
    return teams.some((team) => team.length === winnerNames.length && team.every((playerId) => winnerNames.includes(nameOf(playerId))));
};
