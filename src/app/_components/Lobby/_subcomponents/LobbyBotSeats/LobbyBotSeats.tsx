import React, { useState } from 'react';
import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ILobbyUserProps } from '@/app/_components/Lobby/LobbyTypes';
import { BotDifficulty } from '@/app/_constants/constants';

export const botDifficultyLabels: Record<BotDifficulty, string> = {
    [BotDifficulty.Easy]: 'Easy',
    [BotDifficulty.Normal]: 'Normal',
};

/** The lobby message that seats a bot of this difficulty in the next empty seat */
export const addBotMessage = (difficulty: BotDifficulty): [string, BotDifficulty] => ['addBot', difficulty];

/** The lobby message that takes this bot out of the lobby */
export const removeBotMessage = (botId: string): [string, string] => ['removeBot', botId];

/**
 * Whether the connected player may seat bots and take them out again: the owner of a lobby the server allows bots in
 * (a private best-of-one Twin Suns lobby, on a server with `BOTS_ENABLED`), between games
 */
export const canManageBots = (lobbyState: { botsAllowed?: boolean; lobbyOwnerId?: string; gameOngoing?: boolean } | null | undefined, connectedPlayer: string): boolean =>
    !!lobbyState?.botsAllowed && lobbyState.lobbyOwnerId === connectedPlayer && !lobbyState.gameOngoing;

/** Whether someone other than the connected player, and not a bot, is ready: a bot is always ready, so it locks nothing */
export const anotherPersonIsReady = (users: ILobbyUserProps[] | undefined, connectedPlayer: string): boolean =>
    (users ?? []).some((user) => user.id !== connectedPlayer && !user.isBot && user.ready);

interface IAddBotControlProps {
    onAddBot: (difficulty: BotDifficulty) => void;
}

/** In an empty seat, for the lobby's owner: a difficulty to choose, and a button that seats a bot playing it */
export const AddBotControl: React.FC<IAddBotControlProps> = ({ onAddBot }) => {
    const [difficulty, setDifficulty] = useState(BotDifficulty.Normal);

    // ----------------Styles----------------//
    const styles = {
        row: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '8px',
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
        button: {
            backgroundColor: '#292929',
        },
    };

    return (
        <Box sx={styles.row}>
            <ToggleButtonGroup
                exclusive
                size="small"
                aria-label="Bot difficulty"
                value={difficulty}
                onChange={(_event, value: BotDifficulty | null) => value && setDifficulty(value)}
            >
                {Object.values(BotDifficulty).map((option) => (
                    <ToggleButton key={option} value={option} sx={styles.toggle}>
                        {botDifficultyLabels[option]}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
            <Button variant="contained" sx={styles.button} onClick={() => onAddBot(difficulty)}>
                Add bot
            </Button>
        </Box>
    );
};

interface IBotSeatDetailsProps {
    bot: ILobbyUserProps;

    /** Whether the connected player may take the bot out (`canManageBots`) */
    canRemove: boolean;
    onRemoveBot: (botId: string) => void;
}

/** Under a bot's name: that it is a bot, how well it plays, and for the lobby's owner a button to take it out */
export const BotSeatDetails: React.FC<IBotSeatDetailsProps> = ({ bot, canRemove, onRemoveBot }) => {
    const difficulty = bot.botStrategy && botDifficultyLabels[bot.botStrategy];

    // ----------------Styles----------------//
    const styles = {
        row: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
        },
        caption: {
            color: '#c0c0c0',
            fontSize: '0.9rem',
            whiteSpace: 'nowrap',
        },
        button: {
            color: '#fff',
            borderColor: '#888',
            py: 0,
        },
    };

    return (
        <Box sx={styles.row}>
            <Typography sx={styles.caption}>{difficulty ? `Bot · ${difficulty}` : 'Bot'}</Typography>
            {canRemove && (
                <Button size="small" variant="outlined" sx={styles.button} aria-label={`Remove ${bot.username}`} onClick={() => onRemoveBot(bot.id)}>
                    Remove
                </Button>
            )}
        </Box>
    );
};
