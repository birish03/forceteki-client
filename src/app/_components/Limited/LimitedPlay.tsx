import React, { useState } from 'react';
import { Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { BotDifficulty } from '@/app/_constants/constants';
import { deckProblem, describeRecord, ILimitedDeckChoice, ILimitedEvent, ILimitedOpponent, LimitedKind, LimitedPresence } from '@/app/_utils/limited';
import InviteLink from './InviteLink';
import LimitedCardTile from './LimitedCardTile';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx, toggleSx } from './limitedStyles';

interface ILimitedPlayProps {
    event: ILimitedEvent;
    deck: ILimitedDeckChoice;
    isBusy: boolean;
    onPlayBot: (seat: number, difficulty: BotDifficulty) => void;
    onChallenge: (opponent: ILimitedOpponent) => void;
    onEndChallenge: (opponent: ILimitedOpponent) => void;

    /** Opens a lobby for a friend from another table */
    onOpenLobby: () => void;
}

const presenceNames: Record<LimitedPresence, string> = {
    [LimitedPresence.Here]: 'here',
    [LimitedPresence.Away]: 'away',
    [LimitedPresence.Playing]: 'in a game',
};

const hasPlayed = ({ won, lost, drawn }: ILimitedOpponent) => won + lost + drawn > 0;

interface IOpponentCardProps {
    opponent: ILimitedOpponent;
    children: React.ReactNode;
}

/** Someone at the table, with the leaders they drafted and how the player has done against them */
const OpponentCard: React.FC<IOpponentCardProps> = ({ opponent, children }) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
        {opponent.leaders.length > 0 && (
            <Box sx={{ display: 'flex', gap: '0.25rem' }}>
                {opponent.leaders.map((leader, index) => <LimitedCardTile key={index} card={leader} width="33%" />)}
            </Box>
        )}
        {children}
        {hasPlayed(opponent) && <Typography sx={{ ...hintSx, fontSize: '0.85rem' }}>You: {describeRecord(opponent.won, opponent.lost)}</Typography>}
    </Box>
);

/** Whom to play with the deck: a friend at the table, once they agree, or any of the bots, whenever the player likes */
const LimitedPlay: React.FC<ILimitedPlayProps> = ({ event, deck, isBusy, onPlayBot, onChallenge, onEndChallenge, onOpenLobby }) => {
    const [difficulty, setDifficulty] = useState(BotDifficulty.Hard);
    const problem = deckProblem(deck);
    const isDisabled = isBusy || problem != null;
    const people = event.opponents.filter(({ isBot }) => !isBot);
    const bots = event.opponents.filter(({ isBot }) => isBot);

    return (
        <>
            <Typography sx={{ ...panelSx, ...hintSx }} data-testid="limited-problem">
                {problem ? `Your deck is not ready. ${problem}` : 'Your deck is ready. After a game you come back here, and can change it before the next.'}
            </Typography>

            {people.length > 0 && (
                <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }} data-testid="limited-people">
                    <Box>
                        <Typography component="h2" sx={headingSx}>Play a friend</Typography>
                        <Typography sx={hintSx}>They have to accept. Then the game starts for both of you.</Typography>
                    </Box>
                    <Box sx={cardGridSx('13rem')}>
                        {people.map((opponent) => (
                            <OpponentCard key={opponent.seat} opponent={opponent}>
                                {opponent.challenge === 'sent' ? (
                                    <Button variant="outlined" disabled={isBusy} onClick={() => onEndChallenge(opponent)}>Asked {opponent.name}: take it back</Button>
                                ) : (
                                    <Button variant="contained" sx={mainButtonSx} disabled={isDisabled} onClick={() => onChallenge(opponent)}>
                                        {opponent.challenge === 'received' ? 'Accept: play ' : 'Ask to play '}{opponent.name}
                                    </Button>
                                )}
                                <Typography sx={{ ...hintSx, fontSize: '0.85rem' }}>{opponent.name} is {presenceNames[opponent.presence]}</Typography>
                            </OpponentCard>
                        ))}
                    </Box>
                </Box>
            )}

            {bots.length > 0 && (
                <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                        <Box>
                            <Typography component="h2" sx={headingSx}>Play a bot</Typography>
                            <Typography sx={hintSx}>
                                {event.kind === LimitedKind.Draft ? 'Each bot plays the deck it drafted at your table.' : 'Each bot plays a deck from six packs of its own.'}
                            </Typography>
                        </Box>
                        <ToggleButtonGroup exclusive size="small" value={difficulty} onChange={(_, value: BotDifficulty | null) => value && setDifficulty(value)} aria-label="Bot difficulty">
                            <ToggleButton value={BotDifficulty.Easy} sx={toggleSx}>Easy</ToggleButton>
                            <ToggleButton value={BotDifficulty.Normal} sx={toggleSx}>Normal</ToggleButton>
                            <ToggleButton value={BotDifficulty.Hard} sx={toggleSx}>Hard</ToggleButton>
                        </ToggleButtonGroup>
                    </Box>
                    <Box sx={cardGridSx('13rem')}>
                        {bots.map((opponent) => (
                            <OpponentCard key={opponent.seat} opponent={opponent}>
                                <Button
                                    variant={hasPlayed(opponent) ? 'outlined' : 'contained'}
                                    sx={hasPlayed(opponent) ? undefined : mainButtonSx}
                                    disabled={isDisabled}
                                    onClick={() => onPlayBot(opponent.seat, difficulty)}
                                >
                                    {hasPlayed(opponent) ? 'Play again: ' : 'Play '}{opponent.name}
                                </Button>
                            </OpponentCard>
                        ))}
                    </Box>
                </Box>
            )}

            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {event.kind === LimitedKind.Sealed && bots.length > 0 && (
                    <Box sx={rowSx}>
                        <InviteLink event={event} />
                        <Typography sx={{ ...hintSx, flex: '1 1 12rem' }}>A friend can still join: they open six packs of their own, and take a bot&apos;s seat.</Typography>
                    </Box>
                )}
                <Box sx={rowSx}>
                    <Button variant="outlined" disabled={isDisabled} onClick={onOpenLobby}>Open a lobby</Button>
                    <Typography sx={{ ...hintSx, flex: '1 1 12rem' }}>
                        For a friend with cards from another table: they use Copy deck there, and paste it in the lobby.
                    </Typography>
                </Box>
            </Box>
        </>
    );
};

export default LimitedPlay;
