import { describe, expect, it } from 'vitest';
import { areTeammates, sideColorOf, teamNumberOf, teamOf, winnersAreOneTeam } from '@/app/_utils/teams';

// 2v2 Twin Suns: the game state's `teams` lists each team's player ids (Team 1 first), and is absent without teams
describe('Teams in a game state', () => {
    const players = { a: { name: 'Ann' }, b: { name: 'Ben' }, c: { name: 'Cal' }, d: { name: 'Dee' } };
    const teamGame = { teams: [['a', 'c'], ['b', 'd']], players };
    const freeForAll = { players };

    it('put teammates together, and every player alone without teams', () => {
        expect(teamOf(teamGame, 'c')).toEqual(['a', 'c']);
        expect(areTeammates(teamGame, 'a', 'c')).toBe(true);
        expect(areTeammates(teamGame, 'a', 'b')).toBe(false);
        expect(areTeammates(teamGame, 'a', 'a')).toBe(false);

        expect(teamOf(freeForAll, 'c')).toEqual(['c']);
        expect(areTeammates(freeForAll, 'a', 'c')).toBe(false);
    });

    it('colour the teammate as the viewer\'s own side, and only the enemies as the other', () => {
        expect(sideColorOf(teamGame, 'a', 'a')).toBe('var(--initiative-blue)');
        expect(sideColorOf(teamGame, 'a', 'c')).toBe('var(--initiative-blue)');
        expect(sideColorOf(teamGame, 'a', 'b')).toBe('var(--initiative-red)');
        expect(sideColorOf(freeForAll, 'a', 'c')).toBe('var(--initiative-red)');
    });

    it('number the teams as the lobby did', () => {
        expect(teamNumberOf(teamGame, 'c')).toBe(1);
        expect(teamNumberOf(teamGame, 'd')).toBe(2);
        expect(teamNumberOf(freeForAll, 'a')).toBeNull();
    });

    it('tell a team\'s victory from a shared one', () => {
        expect(winnersAreOneTeam(teamGame, ['Ben', 'Dee'])).toBe(true);
        // tied teams share the victory
        expect(winnersAreOneTeam(teamGame, ['Ann', 'Cal', 'Ben', 'Dee'])).toBe(false);
        expect(winnersAreOneTeam(freeForAll, ['Ann'])).toBe(false);
    });
});
