import React, { ChangeEvent, KeyboardEvent, useEffect, useState } from 'react';
import { Box, Checkbox, FormControlLabel, TextField, Tooltip, Typography } from '@mui/material';
import { Info } from '@mui/icons-material';
import { useGame } from '@/app/_contexts/Game.context';
import { formatUsesClaimCounters, MAX_EXTRA_BASE_HP } from '@/app/_constants/constants';

interface IHouseRulesSettingsProps {

    /** Only the lobby's owner changes the house rules, and not once a player is ready */
    disabled: boolean;
}

/** The extra base HP the host typed, as a whole number the server accepts, or null if it is not one */
export const parseExtraBaseHp = (text: string): number | null => {
    const amount = Number(text.trim());
    return text.trim() !== '' && Number.isInteger(amount) && amount >= 0 && amount <= MAX_EXTRA_BASE_HP ? amount : null;
};

/**
 * The house rules the owner of a private lobby adds to its games: extra HP for every base, and in Twin Suns and Faux
 * Suns the Credit and Restore counters. Everyone in the lobby sees them; the owner changes them.
 */
const HouseRulesSettings: React.FC<IHouseRulesSettingsProps> = ({ disabled }) => {
    const { lobbyState, sendLobbyMessage } = useGame();
    const extraBaseHp: number = lobbyState?.settings?.extraBaseHp ?? 0;
    const creditAndRestoreCounters: boolean = lobbyState?.settings?.creditAndRestoreCounters ?? false;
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
            {showCounters && (
                <FormControlLabel
                    control={
                        <Checkbox
                            sx={styles.checkbox}
                            checked={creditAndRestoreCounters}
                            disabled={disabled}
                            onChange={(event: ChangeEvent<HTMLInputElement>, checked: boolean) =>
                                sendLobbyMessage(['updateSetting', 'creditAndRestoreCounters', checked])
                            }
                        />
                    }
                    label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '6px', lineHeight: 1 }}>
                            <span style={styles.label}>Credit and Restore Counters</span>
                            <Tooltip title="Two more counters to claim in the action phase, like Plan and Blast: claiming Credit gives you a Credit token, and claiming Restore heals 1 damage from your base. Each player still claims only one counter a round.">
                                <Info sx={styles.info} />
                            </Tooltip>
                        </Box>
                    }
                />
            )}
        </>
    );
};

export default HouseRulesSettings;
