/* eslint-disable @typescript-eslint/no-explicit-any */
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { unitsInArena } from '@/app/_components/Gameboard/_subcomponents/arenaUnits';

/** The arenas a unit is drawn in at the Twin Suns table */
export type ArenaName = 'groundArena' | 'spaceArena';

const ARENAS: ArenaName[] = ['spaceArena', 'groundArena'];

/** A card on the board: a unit in an arena (with its place there), a leader or a base */
export interface IBoardCard {
    card: ICardData;
    playerId: string;

    /** The unit's arena and its place among the units there; null for a leader or base */
    arena: ArenaName | null;
    index: number;
}

/** Every card on the board in a game state, by uuid: units (with their upgrades as `subcards`), leaders and bases */
export const boardCardsOf = (gameState: any): Map<string, IBoardCard> => {
    const board = new Map<string, IBoardCard>();
    for (const [playerId, player] of Object.entries<any>(gameState?.players ?? {})) {
        for (const arena of ARENAS) {
            unitsInArena(gameState, playerId, arena).forEach((card, index) => {
                if (card.uuid) {
                    board.set(card.uuid, { card, playerId, arena, index });
                }
            });
        }
        for (const card of [...(player.leaders ?? []), player.base]) {
            if (card?.uuid && !board.has(card.uuid)) {
                board.set(card.uuid, { card, playerId, arena: null, index: 0 });
            }
        }
    }
    return board;
};

const upgradeCount = (card: ICardData): number => (card.subcards ?? card.upgrades ?? []).length;

/**
 * The cards an action changed, from the board before it to the board after: what came into play, took or healed damage,
 * was exhausted, or gained or lost an upgrade. A card readied is left out (the regroup phase readies everything).
 */
export const changedCards = (before: Map<string, IBoardCard>, after: Map<string, IBoardCard>): string[] => {
    const changed: string[] = [];
    for (const [uuid, { card }] of after) {
        const previous = before.get(uuid)?.card;
        if (!previous) {
            changed.push(uuid);
        } else if (
            Number(previous.damage ?? 0) !== Number(card.damage ?? 0) ||
            (!previous.exhausted && !!card.exhausted) ||
            upgradeCount(previous) !== upgradeCount(card)
        ) {
            changed.push(uuid);
        }
    }
    return changed;
};

/** The player taking the action in a game state, if one is (none in the setup and regroup phases) */
export const actingPlayerOf = (gameState: any): string | null => {
    const entry = Object.entries<any>(gameState?.players ?? {}).find(([, player]) => player?.isActionPhaseActivePlayer === true);
    return entry ? entry[0] : null;
};
