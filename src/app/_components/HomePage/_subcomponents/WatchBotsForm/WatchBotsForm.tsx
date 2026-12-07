'use client';
import React, { useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import { BotDifficulty } from '@/app/_constants/constants';
import { botDifficultyLabels } from '@/app/_components/Lobby/_subcomponents/LobbyBotSeats/LobbyBotSeats';

/** What `POST /api/start-bot-game` is sent: a strategy for each seat, in seat order, and 2v2 teams only with four seats */
export interface IBotGameRequest {
    strategies: BotDifficulty[];
    teams: boolean;
}

/** The request for a game of these seats' bots, the first `seatCount` of them */
export const botGameRequest = (seats: BotDifficulty[], seatCount: number, teams: boolean): IBotGameRequest => ({
    strategies: seats.slice(0, seatCount),
    teams: teams && seatCount === 4,
});

/**
 * Starts a game of bots for the signed-in user to watch (development only). Resolves with `null` once it has started,
 * when the board can be opened as a spectator, or else with what went wrong.
 */
export const startBotGameAsync = async (request: IBotGameRequest): Promise<string | null> => {
    try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_ROOT_URL}/api/start-bot-game`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(request),
        });
        if (response.ok) {
            return null;
        }
        const body = await response.json().catch(() => ({}));
        return body?.message ?? `Couldn't start the game of bots (status ${response.status}).`;
    } catch {
        return 'Couldn\'t reach the server to start the game of bots.';
    }
};

/**
 * The Test tab's "Watch Bots" (development only): a Twin Suns game of three or four bots, free for all or 2v2, that the
 * user watches as a spectator who sees every hand and resource, with controls to pause and step through the bots' moves
 * and change how long they take (BotWatchPanel). Needs a signed-in (dev) user.
 */
const WatchBotsForm: React.FC = () => {
    const router = useRouter();
    const [seatCount, setSeatCount] = useState(4);
    const [teams, setTeams] = useState(false);
    const [seats, setSeats] = useState<BotDifficulty[]>([BotDifficulty.Hard, BotDifficulty.Normal, BotDifficulty.Normal, BotDifficulty.Normal]);
    const [error, setError] = useState<string | null>(null);
    const [starting, setStarting] = useState(false);

    const setSeat = (index: number, difficulty: BotDifficulty) => {
        setSeats(seats.map((seat, seatIndex) => (seatIndex === index ? difficulty : seat)));
    };

    const handleWatch = async () => {
        setStarting(true);
        setError(null);
        const failure = await startBotGameAsync(botGameRequest(seats, seatCount, teams));
        setStarting(false);
        if (failure) {
            setError(failure);
            return;
        }
        router.push('/GameBoard?spectator=true');
    };

    // ----------------Styles----------------//
    const styles = {
        container: {
            mt: 3,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
        },
        row: {
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
        },
        seatLabel: {
            minWidth: '64px',
        },
        toggle: {
            color: '#c0c0c0',
            borderColor: '#555',
            px: 1.5,
            py: 0.5,
            '&.Mui-selected': {
                color: '#fff',
                backgroundColor: '#18325199',
            },
        },
        error: {
            color: '#ff6b6b',
        },
    };

    return (
        <Box sx={styles.container}>
            <Typography variant="h2">Watch Bots</Typography>
            <Typography variant="body2">
                A Twin Suns game of bots for you to watch, seeing every hand and resource, with controls to pause them,
                step through their moves, and change how long they take.
            </Typography>
            <Box sx={styles.row}>
                <ToggleButtonGroup
                    exclusive
                    size="small"
                    aria-label="Number of bots"
                    value={seatCount}
                    onChange={(_event, value: number | null) => value && setSeatCount(value)}
                >
                    <ToggleButton value={3} sx={styles.toggle}>3 bots</ToggleButton>
                    <ToggleButton value={4} sx={styles.toggle}>4 bots</ToggleButton>
                </ToggleButtonGroup>
                <FormControlLabel
                    control={<Checkbox checked={teams && seatCount === 4} disabled={seatCount !== 4} onChange={(event) => setTeams(event.target.checked)} />}
                    label="2v2 (seats 1 and 3 against 2 and 4)"
                />
            </Box>
            {seats.slice(0, seatCount).map((seat, index) => (
                <Box key={index} sx={styles.row}>
                    <Typography sx={styles.seatLabel}>Seat {index + 1}</Typography>
                    <ToggleButtonGroup
                        exclusive
                        size="small"
                        aria-label={`Seat ${index + 1} difficulty`}
                        value={seat}
                        onChange={(_event, value: BotDifficulty | null) => value && setSeat(index, value)}
                    >
                        {Object.values(BotDifficulty).map((option) => (
                            <ToggleButton key={option} value={option} sx={styles.toggle}>
                                {botDifficultyLabels[option]}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                </Box>
            ))}
            <Box sx={styles.row}>
                <Button variant="contained" disabled={starting} onClick={handleWatch}>
                    Watch
                </Button>
                {error && <Typography sx={styles.error}>{error}</Typography>}
            </Box>
        </Box>
    );
};

export default WatchBotsForm;
