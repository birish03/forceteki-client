import React from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ILobbyUserProps, LobbyTeam } from '@/app/_components/Lobby/LobbyTypes';

/** 2v2 Twin Suns needs this many players on each of its two teams */
export const PlayersPerTeam = 2;

/** The lobby message that turns 2v2 Twin Suns teams on or off (the lobby's owner, in a private Twin Suns lobby) */
export const teamsSettingMessage = (enabled: boolean): [string, string, boolean] => ['updateSetting', 'teams', enabled];

/** The lobby message that puts a player or bot on a team */
export const setTeamMessage = (userId: string, team: LobbyTeam): [string, string, LobbyTeam] => ['setTeam', userId, team];

/** Whether the lobby's next game is 2v2 Twin Suns: its owner turned teams on */
export const teamsAreOn = (lobbyState: { settings?: { teams?: boolean } } | null | undefined): boolean => !!lobbyState?.settings?.teams;

/**
 * Whether the connected player may turn teams on and off and move players between teams: the owner of a lobby the
 * server allows teams in (a private Twin Suns lobby), between games
 */
export const canManageTeams = (lobbyState: { teamsAllowed?: boolean; lobbyOwnerId?: string; gameOngoing?: boolean } | null | undefined, connectedPlayer: string): boolean =>
    !!lobbyState?.teamsAllowed && lobbyState.lobbyOwnerId === connectedPlayer && !lobbyState.gameOngoing;

/** Whether the players make two full teams, as a 2v2 game needs before it can start */
export const teamsAreFull = (users: ILobbyUserProps[] | undefined): boolean =>
    [LobbyTeam.One, LobbyTeam.Two].every((team) => (users ?? []).filter((user) => user.team === team).length === PlayersPerTeam);

interface ITeamPickerProps {
    user: ILobbyUserProps;

    /** Whether the connected player may move this player to the other team (`canManageTeams`) */
    canChange: boolean;
    onChange: (userId: string, team: LobbyTeam) => void;
}

/** Under a player's name in a 2v2 lobby: their team, which the lobby's owner can change */
export const TeamPicker: React.FC<ITeamPickerProps> = ({ user, canChange, onChange }) => {
    // ----------------Styles----------------//
    const styles = {
        toggle: {
            color: '#c0c0c0',
            borderColor: '#555',
            px: 1.5,
            py: 0.25,
            '&.Mui-selected': {
                color: '#fff',
                backgroundColor: '#18325199',
            },
            '&.Mui-disabled': {
                color: '#888',
            },
            '&.Mui-selected.Mui-disabled': {
                color: '#fff',
            },
        },
        caption: {
            color: '#c0c0c0',
            fontSize: '0.9rem',
        },
    };

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            {!user.team && <Typography sx={styles.caption}>No team</Typography>}
            <ToggleButtonGroup
                exclusive
                size="small"
                aria-label={`Team of ${user.username}`}
                value={user.team ?? null}
                disabled={!canChange}
                onChange={(_event, team: LobbyTeam | null) => team && team !== user.team && onChange(user.id, team)}
            >
                {[LobbyTeam.One, LobbyTeam.Two].map((team) => (
                    <ToggleButton key={team} value={team} sx={styles.toggle}>
                        Team {team}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
        </Box>
    );
};
