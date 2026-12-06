import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import {
    canManageTeams,
    setTeamMessage,
    TeamPicker,
    teamsAreFull,
    teamsAreOn,
    teamsSettingMessage,
} from '@/app/_components/Lobby/_subcomponents/LobbyTeams/LobbyTeams';
import { ILobbyUserProps, LobbyTeam } from '@/app/_components/Lobby/LobbyTypes';
import { theme } from '@/app/_theme/theme';

const deck = { leader: [], base: [], deckCards: [], sideboard: [] };
const member = (id: string, team?: LobbyTeam): ILobbyUserProps => ({ id, username: id, ready: false, deck, team });

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);

// 2v2 Twin Suns: the owner of a private Twin Suns lobby turns teams on and puts each player or bot on Team 1 or Team 2;
// the server says whether a lobby allows teams (`teamsAllowed`) and sends each user's team
describe('Teams in the lobby', () => {
    it('are turned on and managed by the lobby\'s owner, where the server allows them, between games', () => {
        const lobby = { teamsAllowed: true, lobbyOwnerId: 'owner', gameOngoing: false };

        expect(canManageTeams(lobby, 'owner')).toBe(true);
        expect(canManageTeams(lobby, 'guest')).toBe(false);
        expect(canManageTeams({ ...lobby, teamsAllowed: false }, 'owner')).toBe(false);
        expect(canManageTeams({ ...lobby, gameOngoing: true }, 'owner')).toBe(false);
        expect(canManageTeams(null, 'owner')).toBe(false);

        expect(teamsSettingMessage(true)).toEqual(['updateSetting', 'teams', true]);
        expect(teamsSettingMessage(false)).toEqual(['updateSetting', 'teams', false]);
        expect(teamsAreOn({ settings: { teams: true } })).toBe(true);
        expect(teamsAreOn({ settings: {} })).toBe(false);
        expect(teamsAreOn(undefined)).toBe(false);
    });

    it('can start a game only with two teams of two', () => {
        expect(teamsAreFull([member('a', LobbyTeam.One), member('b', LobbyTeam.Two), member('c', LobbyTeam.One), member('d', LobbyTeam.Two)])).toBe(true);
        expect(teamsAreFull([member('a', LobbyTeam.One), member('b', LobbyTeam.One), member('c', LobbyTeam.One), member('d', LobbyTeam.Two)])).toBe(false);
        expect(teamsAreFull([member('a', LobbyTeam.One), member('b', LobbyTeam.Two), member('c', LobbyTeam.One)])).toBe(false);
        expect(teamsAreFull(undefined)).toBe(false);
    });

    it('let the owner move a player to the other team', () => {
        const onChange = vi.fn();
        withTheme(<TeamPicker user={member('guest', LobbyTeam.One)} canChange={true} onChange={onChange} />);

        expect(screen.getByRole('group', { name: 'Team of guest' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Team 1' }).getAttribute('aria-pressed')).toBe('true');

        // the team they are on already changes nothing
        fireEvent.click(screen.getByRole('button', { name: 'Team 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Team 2' }));

        expect(onChange.mock.calls).toEqual([['guest', LobbyTeam.Two]]);
        expect(setTeamMessage('guest', LobbyTeam.Two)).toEqual(['setTeam', 'guest', 2]);
    });

    it('show anyone else each player\'s team without letting them change it', () => {
        const onChange = vi.fn();
        withTheme(<TeamPicker user={member('owner', LobbyTeam.Two)} canChange={false} onChange={onChange} />);

        expect(screen.getByRole('button', { name: 'Team 2' }).getAttribute('aria-pressed')).toBe('true');
        expect(screen.getByRole('button', { name: 'Team 1' }).hasAttribute('disabled')).toBe(true);
    });
});
