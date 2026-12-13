import { describe, expect, it } from 'vitest';
import { unitsInArena } from '@/app/_components/Gameboard/_subcomponents/arenaUnits';
import { stackUnits } from '@/app/_components/Gameboard/_subcomponents/unitStacking';
import { splitStacksForClarity } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/ClarityContext';
import { emptyClaritySnapshot, IClaritySnapshot, PopKind } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/ClarityStore';
import { BotPickRole } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityTypes';
import { loadRenderCapture } from '../../helpers/gameState';

// The four-player board the engine captures: player4 has three Clone Troopers, two of them alike (one stack) and one damaged.
const state = loadRenderCapture('twinSunsBoard', 'player1');
const stacks = stackUnits(unitsInArena(state, '444', 'groundArena'), state, null);
const [stack] = stacks.filter((group) => group.length > 1);

describe('Token stacks in the slow mode', () => {
    it('are left alone while the slow mode draws nothing on their tokens', () => {
        expect(stack).toHaveLength(2);
        expect(splitStacksForClarity(emptyClaritySnapshot, stacks)).toEqual(stacks);
    });

    it('lose a token the slow mode draws on (a bot\'s pick, a mark or a number), drawn on its own just after them', () => {
        const [stayed, picked] = stack;
        const snapshots: IClaritySnapshot[] = [
            { ...emptyClaritySnapshot, picks: new Map([[picked.uuid, { role: BotPickRole.Target, color: '#f00' }]]) },
            { ...emptyClaritySnapshot, marks: new Map([[picked.uuid, '#f00']]) },
            { ...emptyClaritySnapshot, pops: new Map([[picked.uuid, [{ id: 1, text: '-1', kind: PopKind.Damage }]]]) },
        ];
        for (const snapshot of snapshots) {
            const split = splitStacksForClarity(snapshot, stacks);
            const at = split.findIndex((group) => group.includes(stayed));
            expect(split[at]).toEqual([stayed]);
            expect(split[at + 1]).toEqual([picked]);
            expect(split).toHaveLength(stacks.length + 1);
        }
    });
});
