import { describe, expect, it } from 'vitest';
import { unitWidthFor } from '@/app/_components/Gameboard/TwinSunsBoard/SeatArena';

// How large each unit is drawn in an arena of the Twin Suns table, which has to show every unit without scrolling
describe('unitWidthFor', () => {
    it('draws a few units at full size in a roomy arena', () => {
        expect(unitWidthFor(2, 300, 160)).toBe(96);
    });

    it('lays a wide, short arena out in one row', () => {
        // 4 units in a row are 50px wide each; 2 rows of 2 would be limited by the height to 41px
        expect(unitWidthFor(4, 218, 110)).toBe(50);
    });

    it('wraps into rows when that lets the units be larger', () => {
        // one row of 6 would be 21px each; two rows of 3 are 41px, limited by the height
        expect(unitWidthFor(6, 160, 110)).toBe(41);
    });

    it('keeps every unit in the arena, however many there are', () => {
        const width = unitWidthFor(12, 240, 120);
        const columns = Math.floor((240 + 6) / (width + 6));
        const rows = Math.ceil(12 / columns);
        expect(rows * width * 1.25 + (rows - 1) * 6).toBeLessThanOrEqual(120);
    });

    it('keeps room under every row for the buttons of a damage distribution', () => {
        expect(unitWidthFor(2, 300, 110)).toBe(88);
        // 34px under the one row: (110 - 34) / 1.25
        expect(unitWidthFor(2, 300, 110, 34, 34)).toBe(60);

        const width = unitWidthFor(12, 240, 200, 34, 34);
        const columns = Math.floor((240 + 6) / (width + 6));
        const rows = Math.ceil(12 / columns);
        expect(rows * width * 1.25 + rows * 34).toBeLessThanOrEqual(200);
    });
});
