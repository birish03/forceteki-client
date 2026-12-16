import React, { useState } from 'react';
import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { ILobbyUserProps } from '@/app/_components/Lobby/LobbyTypes';
import { BotDifficulty, BotPersona } from '@/app/_constants/constants';
import StyledTextField from '@/app/_components/_sharedcomponents/_styledcomponents/StyledTextField';
import { IUser } from '@/app/_contexts/UserTypes';
import { parseInputAsDeckData } from '@/app/_utils/checkJson';
import { getDeckFetchErrorContent } from '@/app/_utils/deckFetchErrorContent';
import { DeckFetchError, fetchDeckData } from '@/app/_utils/fetchDeckData';
import { getUserPayload } from '@/app/_utils/ServerAndLocalStorageUtils';
import { getReadableDeckErrors } from '@/app/_validators/DeckValidation/getReadableDeckErrors';

export const botDifficultyLabels: Record<BotDifficulty, string> = {
    [BotDifficulty.Easy]: 'Easy',
    [BotDifficulty.Normal]: 'Normal',
    [BotDifficulty.Hard]: 'Hard',
    [BotDifficulty.Diplomat]: 'Diplomat',
};

/** What the owner can add: a bot of some difficulty, or one of the Diplomats by name */
export type BotOption = Exclude<BotDifficulty, BotDifficulty.Diplomat> | BotPersona;

const botOptionLabels: Record<BotOption, string> = {
    [BotDifficulty.Easy]: 'Easy',
    [BotDifficulty.Normal]: 'Normal',
    [BotDifficulty.Hard]: 'Hard',
    [BotPersona.K2SO]: 'K-2SO',
    [BotPersona.IG88]: 'IG-88',
    [BotPersona.L337]: 'L3-37',
};

const isPersona = (option: BotOption): option is BotPersona => (Object.values(BotPersona) as string[]).includes(option);

/** The lobby message that seats this bot in the next empty seat */
export const addBotMessage = (option: BotOption): string[] => (isPersona(option) ? ['addBot', BotDifficulty.Diplomat, option] : ['addBot', option]);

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

/**
 * Gives a bot the deck from a deck link (from any site the deck import takes) or a deck pasted as JSON, through the
 * server's `change-bot-deck` route. Resolves with `null` once the bot has the deck, or else with what to tell the owner:
 * the server takes only a deck legal in the lobby as it stands, since a bot cannot fix one.
 */
export const changeBotDeckAsync = async (lobbyId: string, botId: string, deckInput: string, user: IUser | null): Promise<string | null> => {
    const input = deckInput.trim();
    try {
        const parsedInput = parseInputAsDeckData(input);
        if (parsedInput.type === 'invalid') {
            return 'That is neither a deck link from a supported site nor a deck in JSON.';
        }
        const deck = parsedInput.type === 'url' ? await fetchDeckData(input, false) : parsedInput.data;

        const response = await fetch(`${process.env.NEXT_PUBLIC_ROOT_URL}/api/lobby/${lobbyId}/change-bot-deck`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ botId, deck, user: getUserPayload(user) }),
        });
        if (response.ok) {
            return null;
        }

        const body = await response.json().catch(() => ({}));
        if (body?.errorCode === 'IllegalDeck' && body.importDeckErrors) {
            return ['That deck is not legal in this lobby.', ...getReadableDeckErrors(body.importDeckErrors)].join(' ');
        }
        return body?.error ?? `Couldn't change the bot's deck (status ${response.status}).`;
    } catch (error) {
        if (error instanceof DeckFetchError) {
            return getDeckFetchErrorContent(error).summary;
        }
        return 'Couldn\'t change the bot\'s deck.';
    }
};

interface IAddBotControlProps {

    /** Whether a Diplomat may take the seat: the server has one language model, for one Diplomat at a time */
    diplomatAllowed: boolean;
    onAddBot: (option: BotOption) => void;
}

/** In an empty seat, for the lobby's owner: a difficulty to choose, and a button that seats a bot playing it */
export const AddBotControl: React.FC<IAddBotControlProps> = ({ diplomatAllowed, onAddBot }) => {
    const [chosen, setDifficulty] = useState<BotOption>(BotDifficulty.Normal);
    const options = (Object.keys(botOptionLabels) as BotOption[]).filter((option) => diplomatAllowed || !isPersona(option));
    // the Diplomat may have been seated, here or at another table, since it was chosen here
    const difficulty = options.includes(chosen) ? chosen : BotDifficulty.Hard;

    // ----------------Styles----------------//
    const styles = {
        row: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '8px',
        },
        // two rows of three: the players' column is too narrow for all six side by side
        options: {
            display: 'grid',
            gridTemplateColumns: 'repeat(3, auto)',
        },
        toggle: {
            color: '#c0c0c0',
            px: 1,
            py: 0.5,
            fontSize: '0.75rem',
            whiteSpace: 'nowrap',
            '&.MuiToggleButtonGroup-grouped': {
                border: '1px solid #555',
                borderRadius: 0,
                margin: '0 -1px -1px 0',
            },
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
                sx={styles.options}
                value={difficulty}
                onChange={(_event, value: BotOption | null) => value && setDifficulty(value)}
            >
                {options.map((option) => (
                    <ToggleButton key={option} value={option} sx={styles.toggle}>
                        {botOptionLabels[option]}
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

    /** Whether the connected player may take the bot out and change its deck (`canManageBots`) */
    canManage: boolean;
    onRemoveBot: (botId: string) => void;

    /** Gives the bot the deck from a link or JSON; resolves with `null` once it has it, or with what went wrong (`changeBotDeckAsync`) */
    onChangeDeck: (botId: string, deckInput: string) => Promise<string | null>;
}

/**
 * Under a bot's name: that it is a bot and how well it plays, and for the lobby's owner a button to take it out and a
 * box to give it a deck from a link
 */
export const BotSeatDetails: React.FC<IBotSeatDetailsProps> = ({ bot, canManage, onRemoveBot, onChangeDeck }) => {
    const difficulty = bot.botStrategy && botDifficultyLabels[bot.botStrategy];
    const [editingDeck, setEditingDeck] = useState(false);
    const [deckInput, setDeckInput] = useState('');
    const [deckError, setDeckError] = useState<string | null>(null);
    const [changingDeck, setChangingDeck] = useState(false);

    const closeDeckForm = () => {
        setEditingDeck(false);
        setDeckInput('');
        setDeckError(null);
    };

    const handleUseDeck = async () => {
        setChangingDeck(true);
        const error = await onChangeDeck(bot.id, deckInput);
        setChangingDeck(false);
        if (error) {
            setDeckError(error);
        } else {
            closeDeckForm();
        }
    };

    // ----------------Styles----------------//
    const styles = {
        container: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
        },
        row: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '4px 8px',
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
        deckForm: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            maxWidth: '360px',
        },
        error: {
            color: '#ff6b6b',
            fontSize: '0.85rem',
            maxWidth: '360px',
            textAlign: 'center',
        },
    };

    return (
        <Box sx={styles.container}>
            <Box sx={styles.row}>
                <Typography sx={styles.caption}>{difficulty ? `Bot · ${difficulty}` : 'Bot'}</Typography>
                {canManage && (
                    <>
                        <Button
                            size="small"
                            variant="outlined"
                            sx={styles.button}
                            aria-label={`Change ${bot.username}'s deck`}
                            onClick={() => (editingDeck ? closeDeckForm() : setEditingDeck(true))}
                        >
                            {editingDeck ? 'Cancel' : 'Deck'}
                        </Button>
                        <Button size="small" variant="outlined" sx={styles.button} aria-label={`Remove ${bot.username}`} onClick={() => onRemoveBot(bot.id)}>
                            Remove
                        </Button>
                    </>
                )}
            </Box>
            {canManage && editingDeck && (
                <Box sx={styles.deckForm}>
                    <StyledTextField
                        type="text"
                        placeholder="Deck link for the bot"
                        value={deckInput}
                        onChange={(event: React.ChangeEvent<HTMLInputElement>) => setDeckInput(event.target.value)}
                        inputProps={{ 'aria-label': `Deck link for ${bot.username}` }}
                    />
                    <Button
                        size="small"
                        variant="contained"
                        disabled={changingDeck || deckInput.trim().length === 0}
                        onClick={handleUseDeck}
                    >
                        Use
                    </Button>
                </Box>
            )}
            {canManage && editingDeck && deckError && (
                <Typography role="alert" sx={styles.error}>{deckError}</Typography>
            )}
        </Box>
    );
};
