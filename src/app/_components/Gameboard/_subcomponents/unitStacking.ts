/* eslint-disable @typescript-eslint/no-explicit-any */
import { CardStyle, ICardData, IOngoingEffectSummary } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { cannotBeAttacked, hasSentinel, isBlanked, isStolen } from '@/app/_components/_sharedcomponents/Cards/cardUtils';
import { IDistributionPromptData } from '@/app/_hooks/useDistributionPrompt';

/**
 * Groups identical token units into stacks; a group sits where its first card was. Everything else
 * (non-token units, clones, units holding captured cards) is a group of one.
 *
 * Tokens share a stack when everything a player can see or act on matches: state, stats, status icons,
 * selection, upgrades, ongoing effects from other cards (e.g. Scramble Fighters' "can't attack bases"),
 * and the amount assigned to them in a distribution prompt.
 */
export const groupUnits = (cards: ICardData[], effects: IOngoingEffectSummary[], assigned: ReadonlyMap<string, number>): ICardData[][] => {
    const groups = new Map<string, ICardData[]>();
    for (const card of cards) {
        let key = card.uuid;
        if (card.printedType === 'tokenUnit' && !card.clonedCardId && !card.capturedCards?.length) {
            const subcards = card.subcards ?? [];
            const ownUuids = new Set([card.uuid, ...subcards.map((s) => s.uuid)]);
            key = JSON.stringify([
                card.id, card.exhausted, card.damage, card.power, card.hp,
                card.selectable, card.selected, card.isAttacker, card.isDefender,
                hasSentinel(card, CardStyle.InPlay), cannotBeAttacked(card, CardStyle.InPlay),
                isBlanked(card, CardStyle.InPlay), isStolen(card, CardStyle.InPlay),
                subcards.map((s) => JSON.stringify([s.id, s.selectable, s.selected])).sort(),
                effects
                    .filter((e) => e.targets.includes(card.uuid) && !ownUuids.has(e.sourceCardUuid))
                    .map((e) => `${e.sourceCardUuid}:${e.source.effectDescription ?? ''}`)
                    .sort(),
                assigned.get(card.uuid) ?? 0,
            ]);
        }
        groups.set(key, [...(groups.get(key) ?? []), card]);
    }
    return [...groups.values()];
};

/**
 * A player's units in an arena (from `unitsInArena`) as the board draws them: identical tokens in stacks
 * ({@link groupUnits}), split by the game's ongoing effects and, during a distribution prompt, by the amount
 * assigned to each (0 when none). Both the two-player board and the Twin Suns table use it.
 */
export const stackUnits = (units: ICardData[], gameState: any, distributionPromptData: IDistributionPromptData | null): ICardData[][] => {
    const assigned = new Map(
        (distributionPromptData?.valueDistribution ?? []).map((entry) => [entry.uuid, entry.amount] as [string, number])
    );
    const ongoingEffects: IOngoingEffectSummary[] = gameState?.ongoingEffects ?? [];
    return groupUnits(units, ongoingEffects, assigned);
};
