import { describe, expect, it } from 'vitest';
import { parseExtraBaseHp } from '@/app/_components/Lobby/_subcomponents/HouseRulesSettings/HouseRulesSettings';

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
