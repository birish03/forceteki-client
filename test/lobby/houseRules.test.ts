import { describe, expect, it } from 'vitest';
import { parseExtraBaseHp } from '@/app/_components/Lobby/_subcomponents/HouseRulesSettings/HouseRulesSettings';
import { ClaimCounter, countersInGame } from '@/app/_components/Gameboard/TwinSunsBoard/twinSunsSeats';

// What the host of a private lobby may type as the extra HP of every base: a whole number from 0 to 50, as the server accepts
describe('parseExtraBaseHp', () => {
    it('reads a whole number from 0 to 50', () => {
        expect(parseExtraBaseHp('0')).toBe(0);
        expect(parseExtraBaseHp(' 10 ')).toBe(10);
        expect(parseExtraBaseHp('50')).toBe(50);
    });

    it('refuses anything else', () => {
        for (const text of ['', ' ', '-1', '51', '2.5', 'ten', '1e1x']) {
            expect(parseExtraBaseHp(text), `'${text}'`).toBeNull();
        }
    });
});

// The counters at the table: the house rules add Credit and Restore each on its own
describe('countersInGame', () => {
    const twinSuns = [ClaimCounter.Initiative, ClaimCounter.Plan, ClaimCounter.Blast];

    it('has Initiative, Plan and Blast without house rules', () => {
        expect(countersInGame({})).toEqual(twinSuns);
    });

    it('adds the Credit and Restore counters the house rules turn on', () => {
        expect(countersInGame({ houseRules: { creditCounter: true, restoreCounter: false } })).toEqual([...twinSuns, ClaimCounter.Credit]);
        expect(countersInGame({ houseRules: { creditCounter: false, restoreCounter: true } })).toEqual([...twinSuns, ClaimCounter.Restore]);
        expect(countersInGame({ houseRules: { creditCounter: true, restoreCounter: true } }))
            .toEqual([...twinSuns, ClaimCounter.Credit, ClaimCounter.Restore]);
    });
});
