/* eslint-disable @typescript-eslint/no-explicit-any */
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';

/** Groups cards that are attached to another card (an upgrade, or a captured card) by the uuid of that card. */
const groupByParent = (cards: ICardData[]): Record<string, ICardData[]> => {
    const byParent: Record<string, ICardData[]> = {};
    for (const card of cards) {
        if (card.parentCardId) {
            (byParent[card.parentCardId] ??= []).push(card);
        }
    }
    return byParent;
};

/**
 * The units a player has in an arena, as the board draws them: each with `subcards` (its upgrades) and `capturedCards`.
 *
 * An upgrade is listed in its controller's arena and a captured card in its captor's capture zone, which need not be the
 * unit's controller, so both are looked up across every player.
 */
export const unitsInArena = (gameState: any, playerId: string, arena: string): ICardData[] => {
    const players: any[] = Object.values(gameState?.players ?? {});
    const upgradesByUnit = groupByParent(players.flatMap((player) => player.cardPiles[arena] ?? []));
    const capturedByUnit = groupByParent(players.flatMap((player) => player.cardPiles['capturedZone'] ?? []));

    return (gameState?.players[playerId]?.cardPiles[arena] ?? [])
        .filter((card: ICardData) => !card.parentCardId)
        .map((card: ICardData) => ({
            ...card,
            subcards: card.uuid ? upgradesByUnit[card.uuid] ?? [] : [],
            capturedCards: card.uuid ? capturedByUnit[card.uuid] ?? [] : [],
        }));
};

/** The cards captured by the card with this uuid (a unit or a base), from every player's capture zone. */
export const cardsCapturedBy = (gameState: any, cardUuid: string | undefined): ICardData[] => {
    if (!cardUuid) {
        return [];
    }
    const players: any[] = Object.values(gameState?.players ?? {});
    return players.flatMap((player) => player.cardPiles['capturedZone'] ?? [])
        .filter((card: ICardData) => card.parentCardId === cardUuid);
};
