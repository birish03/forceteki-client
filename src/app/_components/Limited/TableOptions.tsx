import React from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { FewestPlayers, ILimitedOptions, MatchUps, MostPlayers } from '@/app/_utils/limited';
import { hintSx, rowSx, toggleSx } from './limitedStyles';

interface ITableOptionsProps {
    options: ILimitedOptions;

    /** How many people sit at the table already: it needs as many seats */
    people?: number;

    /** Whether seats can stay empty, which leaves the friends among themselves */
    offersEmptySeats?: boolean;
    disabled?: boolean;
    onChange: (options: ILimitedOptions) => void;
}

const matchUps: Record<MatchUps, { name: string; text: string }> = {
    [MatchUps.Free]: { name: 'Free play', text: 'Play anyone at the table, as often as you like.' },
    [MatchUps.Swiss]: { name: 'Swiss', text: 'Three rounds of one game. Nobody is out: winners meet winners, and the most points win.' },
    [MatchUps.Bracket]: { name: 'Bracket', text: 'One game a match. The winner goes on and the loser is out, until one is left.' },
};

/** What the host's choices mean, for the others at the table */
export const describeOptions = ({ players, bots, matches }: ILimitedOptions) =>
    `Up to ${players} players${bots ? ', with bots in the empty seats' : ' and no bots'}. ${matchUps[matches].name}: ${matchUps[matches].text}`;

/** How many play, whether bots fill the table, and how the players are matched up */
const TableOptions: React.FC<ITableOptionsProps> = ({ options, people = 1, offersEmptySeats = false, disabled = false, onChange }) => {
    const sizes = Array.from({ length: MostPlayers - FewestPlayers + 1 }, (_, index) => FewestPlayers + index);
    const labelSx = { margin: 0, fontWeight: 600, flex: '0 0 7rem' };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <Box sx={rowSx}>
                <Typography sx={labelSx}>Players</Typography>
                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={options.players}
                    disabled={disabled}
                    onChange={(_, players: number | null) => players && onChange({ ...options, players })}
                    aria-label="Players"
                >
                    {sizes.map((size) => (
                        <ToggleButton key={size} value={size} disabled={disabled || size < people} aria-label={`${size} players`} sx={{ ...toggleSx, minWidth: '2.3rem' }}>{size}</ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </Box>
            {offersEmptySeats && (
                <Box sx={rowSx}>
                    <Typography sx={labelSx}>Empty seats</Typography>
                    <ToggleButtonGroup
                        exclusive
                        size="small"
                        value={options.bots}
                        disabled={disabled}
                        onChange={(_, bots: boolean | null) => bots != null && onChange({ ...options, bots })}
                        aria-label="Empty seats"
                    >
                        <ToggleButton value sx={toggleSx}>Bots take them</ToggleButton>
                        <ToggleButton value={false} sx={toggleSx}>No bots</ToggleButton>
                    </ToggleButtonGroup>
                </Box>
            )}
            <Box sx={rowSx}>
                <Typography sx={labelSx}>Matches</Typography>
                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={options.matches}
                    disabled={disabled}
                    onChange={(_, matches: MatchUps | null) => matches && onChange({ ...options, matches })}
                    aria-label="Matches"
                >
                    {Object.values(MatchUps).map((matches) => <ToggleButton key={matches} value={matches} sx={toggleSx}>{matchUps[matches].name}</ToggleButton>)}
                </ToggleButtonGroup>
            </Box>
            <Typography sx={hintSx}>{matchUps[options.matches].text}</Typography>
        </Box>
    );
};

export default TableOptions;
