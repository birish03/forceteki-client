import React, { ChangeEvent, useEffect, useState } from 'react';
import { Box, Checkbox, FormControlLabel, Slider, Tooltip, Typography } from '@mui/material';
import { Info } from '@mui/icons-material';
import { useGame } from '@/app/_contexts/Game.context';
import { ISlowModeSettings, SlowModeChange } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityTypes';

/** The lobby message that changes the slow mode: any of its fields, the rest kept as they are */
export const slowModeMessage = (change: SlowModeChange): [string, string, SlowModeChange] => ['updateSetting', 'slowMode', change];

/** What of a lobby state the slow mode reads */
type SlowModeLobbyState = { slowModeAllowed?: boolean; lobbyOwnerId?: string; settings?: { slowMode?: ISlowModeSettings } } | null | undefined;

/** The lobby's slow mode, where it has one: a private Twin Suns lobby */
export const slowModeOf = (lobbyState: SlowModeLobbyState): ISlowModeSettings | null =>
    (lobbyState?.slowModeAllowed && lobbyState.settings?.slowMode) || null;

/** Only the lobby's owner changes the slow mode, at any time, during a game too */
export const canChangeSlowMode = (lobbyState: SlowModeLobbyState, connectedPlayer: string | undefined): boolean =>
    !!connectedPlayer && !!lobbyState?.slowModeAllowed && lobbyState.lobbyOwnerId === connectedPlayer;

/** A wait in milliseconds as the sliders show it: in seconds, without trailing zeros */
export const secondsLabel = (ms: number): string => `${Number((ms / 1000).toFixed(2))} s`;

/** The longest wait the sliders offer; the server takes up to 5 s, but more than this only drags the game out */
export const SLOW_MODE_SLIDER_MAX_MS = 3000;

/** The slow mode's parts, each on its own */
const partSettings = [
    {
        field: 'botPicks',
        label: 'Bot\'s clicks',
        help: 'Lights up each card a bot clicks in its seat\'s colour, with what it picked it as: the card it is using, an attacker, a defender or a target.',
    },
    {
        field: 'numbers',
        label: 'Numbers & marks',
        help: 'The damage dealt floats up from each card it hit, "Defeated" from each unit defeated, and a dashed outline marks every card the last action changed.',
    },
    {
        field: 'inOrder',
        label: 'In order',
        help: 'Shows the damage of an attack or ability one step at a time, in the order it was dealt, rather than all at once. A defeated unit stays where it was until its step.',
    },
] as const;

/** The slow mode's waits */
const waitSettings = [
    {
        field: 'waitMs',
        label: 'Wait per click',
        help: 'How long each bot waits before each click it makes.',
    },
    {
        field: 'pauseAfterDamageMs',
        label: 'Pause after damage',
        help: 'How much longer a bot waits after a click that dealt damage or defeated a unit, so you can see what happened.',
    },
] as const;

interface IWaitSliderProps {
    label: string;
    value: number;
    disabled: boolean;
    onCommit: (ms: number) => void;
}

/** A slider for one of the waits: it sends the new wait once it is let go, not at every step of the drag */
const WaitSlider: React.FC<IWaitSliderProps> = ({ label, value, disabled, onCommit }) => {
    const [shown, setShown] = useState(value);
    useEffect(() => setShown(value), [value]);

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Slider
                size="small"
                aria-label={label}
                min={0}
                max={SLOW_MODE_SLIDER_MAX_MS}
                step={250}
                value={Math.min(shown, SLOW_MODE_SLIDER_MAX_MS)}
                disabled={disabled}
                onChange={(_event, newValue) => setShown(newValue as number)}
                onChangeCommitted={(_event, newValue) => {
                    if (newValue !== value) {
                        onCommit(newValue as number);
                    }
                }}
                sx={{ flex: 1, maxWidth: '220px' }}
            />
            <span style={{ minWidth: '3.5em', color: disabled ? '#c0c0c0' : '#fff' }}>{secondsLabel(shown)}</span>
        </Box>
    );
};

interface ISlowModeControlsProps {
    slowMode: ISlowModeSettings;

    /** Everyone sees the slow mode; only the lobby's owner changes it */
    disabled: boolean;
    onChange: (change: SlowModeChange) => void;
}

/** The slow mode's controls: on or off, and while it is on, each of its parts and its two waits */
export const SlowModeControls: React.FC<ISlowModeControlsProps> = ({ slowMode, disabled, onChange }) => {
    // ----------------Styles----------------//
    const styles = {
        label: {
            color: disabled ? '#c0c0c0' : '#fff',
            fontSize: '1rem',
        },
        labelRow: {
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            lineHeight: 1,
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
        parts: {
            display: 'flex',
            flexDirection: 'column',
            pl: '28px',
        },
        wait: {
            mt: 0.5,
        },
        note: {
            color: '#a0a0a0',
            fontSize: '0.85rem',
            mt: 0.25,
        },
    };

    const labelWithHelp = (label: string, help: string) => (
        <Box sx={styles.labelRow}>
            <span style={styles.label}>{label}</span>
            <Tooltip title={help}>
                <Info sx={styles.info} />
            </Tooltip>
        </Box>
    );

    return (
        <Box data-testid="slow-mode-settings">
            <FormControlLabel
                control={
                    <Checkbox
                        sx={styles.checkbox}
                        checked={slowMode.enabled}
                        disabled={disabled}
                        onChange={(_event: ChangeEvent<HTMLInputElement>, checked: boolean) => onChange({ enabled: checked })}
                    />
                }
                label={labelWithHelp(
                    'Slow Mode (beta)',
                    'Slows the bots down and shows on the board what each of them does, for everyone at the table. The host can change it at any time, during a game too.'
                )}
            />
            {slowMode.enabled && (
                <Box sx={styles.parts}>
                    {partSettings.map(({ field, label, help }) => (
                        <FormControlLabel
                            key={field}
                            control={
                                <Checkbox
                                    size="small"
                                    sx={styles.checkbox}
                                    checked={slowMode[field]}
                                    disabled={disabled}
                                    onChange={(_event: ChangeEvent<HTMLInputElement>, checked: boolean) => onChange({ [field]: checked })}
                                />
                            }
                            label={labelWithHelp(label, help)}
                        />
                    ))}
                    {waitSettings.map(({ field, label, help }) => (
                        <Box key={field} sx={styles.wait}>
                            {labelWithHelp(label, help)}
                            <WaitSlider
                                label={label}
                                value={slowMode[field]}
                                disabled={disabled}
                                onCommit={(ms) => onChange({ [field]: ms })}
                            />
                        </Box>
                    ))}
                </Box>
            )}
            {disabled && (
                <Typography sx={styles.note}>Only the host can change the slow mode.</Typography>
            )}
        </Box>
    );
};

interface ISlowModeSettingsProps {

    /** The heading over the controls; the lobby and the in-game settings each style their own */
    heading: React.ReactNode;
}

/**
 * The slow mode of a private Twin Suns lobby, for its players: the host changes it, in the lobby or during a game, and
 * everyone else sees what it is. Shows nothing in any other lobby.
 */
const SlowModeSettings: React.FC<ISlowModeSettingsProps> = ({ heading }) => {
    const { lobbyState, connectedPlayer, sendLobbyMessage } = useGame();
    const slowMode = slowModeOf(lobbyState);
    if (!slowMode) {
        return null;
    }

    return (
        <>
            {heading}
            <SlowModeControls
                slowMode={slowMode}
                disabled={!canChangeSlowMode(lobbyState, connectedPlayer)}
                onChange={(change) => sendLobbyMessage(slowModeMessage(change))}
            />
        </>
    );
};

export default SlowModeSettings;
