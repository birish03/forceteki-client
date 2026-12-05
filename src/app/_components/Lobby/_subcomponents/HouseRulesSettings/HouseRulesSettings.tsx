import React, { ChangeEvent, KeyboardEvent, useEffect, useState } from 'react';
import { Box, Checkbox, FormControlLabel, TextField, Tooltip, Typography } from '@mui/material';
import { Info } from '@mui/icons-material';
import { useGame } from '@/app/_contexts/Game.context';
import { formatUsesClaimCounters, MAX_EXTRA_BASE_HP } from '@/app/_constants/constants';
import { teamsAreOn, teamsSettingMessage } from '@/app/_components/Lobby/_subcomponents/LobbyTeams/LobbyTeams';

interface IHouseRulesSettingsProps {

    /** Only the lobby's owner changes the house rules, and not once a player is ready */
    disabled: boolean;
}

/** The extra base HP the host typed, as a whole number the server accepts, or null if it is not one */
export const parseExtraBaseHp = (text: string): number | null => {
    const amount = Number(text.trim());
    return text.trim() !== '' && Number.isInteger(amount) && amount >= 0 && amount <= MAX_EXTRA_BASE_HP ? amount : null;
};

/** The house rules' extra counters (Twin Suns and Faux Suns): the lobby setting that adds each, and what it does */
const counterSettings = [
    {
        setting: 'creditCounter',
        label: 'Credit Counter',
        help: 'One more counter to claim in the action phase, like Plan and Blast: claiming it gives you a Credit token. Each player still claims only one counter a round.',
    },
    {
        setting: 'restoreCounter',
        label: 'Restore Counter',
        help: 'One more counter to claim in the action phase, like Plan and Blast: claiming it heals 1 damage from your base. Each player still claims only one counter a round.',
    },
] as const;

/**
 * The house rules the owner of a private lobby adds to its games: extra HP for every base, and in Twin Suns and Faux
 * Suns the Credit and Restore counters, each on its own. Everyone in the lobby sees them; the owner changes them.
 */
const HouseRulesSettings: React.FC<IHouseRulesSettingsProps> = ({ disabled }) => {
    const { lobbyState, sendLobbyMessage } = useGame();
    const extraBaseHp: number = lobbyState?.settings?.extraBaseHp ?? 0;
    const showCounters = formatUsesClaimCounters(lobbyState?.gameFormat);

    // what the owner is typing; sent when they leave the field or press Enter, so each keystroke is not a change of its own
    const [extraBaseHpText, setExtraBaseHpText] = useState(String(extraBaseHp));
    useEffect(() => {
        setExtraBaseHpText(String(extraBaseHp));
    }, [extraBaseHp]);

    const commitExtraBaseHp = () => {
        const amount = parseExtraBaseHp(extraBaseHpText);
        if (amount === null) {
            setExtraBaseHpText(String(extraBaseHp));
        } else if (amount !== extraBaseHp) {
            sendLobbyMessage(['updateSetting', 'extraBaseHp', amount]);
        }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            (event.target as HTMLInputElement).blur();
        }
    };

    // ----------------Styles----------------//
    const styles = {
        heading: {
            fontSize: '1.2rem',
            fontWeight: '600',
            color: 'white',
            mt: 1,
            mb: 0.5,
        },
        label: {
            color: disabled ? '#c0c0c0' : '#fff',
            fontSize: '1rem',
        },
        row: {
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            mb: 0.5,
        },
        numberField: {
            width: '5.5rem',
            '& .MuiInputBase-input': {
                color: '#fff',
                py: '4px',
            },
            '& .MuiOutlinedInput-notchedOutline': {
                borderColor: '#666',
            },
            '& .Mui-disabled .MuiInputBase-input': {
                WebkitTextFillColor: '#c0c0c0',
            },
        },
        checkbox: {
            color: '#fff',
            '&.Mui-checked': {
                color: '#fff',
            },
            '&.Mui-disabled': {
                color: 'rgba(255, 255, 255, 0.3)',
            },
        },
        info: {
            fontSize: '14px',
            color: '#1976d2',
            backgroundColor: '#fff',
            borderRadius: '50%',
            cursor: 'help',
            opacity: disabled ? 0.5 : 1,
        },
    };

    return (
        <>
            <Typography variant="h5" sx={styles.heading}>
                House Rules
            </Typography>
            <Box sx={styles.row}>
                <span style={styles.label}>Extra Base HP</span>
                <TextField
                    size="small"
                    type="number"
                    value={extraBaseHpText}
                    disabled={disabled}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => setExtraBaseHpText(event.target.value)}
                    onBlur={commitExtraBaseHp}
                    onKeyDown={handleKeyDown}
                    inputProps={{ min: 0, max: MAX_EXTRA_BASE_HP, step: 1, 'aria-label': 'Extra base HP' }}
                    sx={styles.numberField}
                />
                <Tooltip title={`Added to the HP of every base in the game, from 0 to ${MAX_EXTRA_BASE_HP}.`}>
                    <Info sx={styles.info} />
                </Tooltip>
            </Box>
            {lobbyState?.teamsAllowed && (
                <FormControlLabel
                    control={
                        <Checkbox
                            sx={styles.checkbox}
                            checked={teamsAreOn(lobbyState)}
                            disabled={disabled}
                            onChange={(event: ChangeEvent<HTMLInputElement>, checked: boolean) => sendLobbyMessage(teamsSettingMessage(checked))}
                        />
                    }
                    label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '6px', lineHeight: 1 }}>
                            <span style={styles.label}>2v2 Teams</span>
                            <Tooltip title="Four players in two teams of two, each with their own Twin Suns deck. Teammates sit across from each other and see each other's hands. Friendly effects can use your teammate's units, but you only attack with your own. When a player is eliminated, the game ends at the end of the phase and the team with the most base HP left wins.">
                                <Info sx={styles.info} />
                            </Tooltip>
                        </Box>
                    }
                />
            )}
            {showCounters && counterSettings.map(({ setting, label, help }) => (
                <FormControlLabel
                    key={setting}
                    control={
                        <Checkbox
                            sx={styles.checkbox}
                            checked={lobbyState?.settings?.[setting] ?? false}
                            disabled={disabled}
                            onChange={(event: ChangeEvent<HTMLInputElement>, checked: boolean) =>
                                sendLobbyMessage(['updateSetting', setting, checked])
                            }
                        />
                    }
                    label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '6px', lineHeight: 1 }}>
                            <span style={styles.label}>{label}</span>
                            <Tooltip title={help}>
                                <Info sx={styles.info} />
                            </Tooltip>
                        </Box>
                    }
                />
            ))}
        </>
    );
};

export default HouseRulesSettings;
