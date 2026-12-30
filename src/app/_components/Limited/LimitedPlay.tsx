import React, { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { BotDifficulty } from '@/app/_constants/constants';
import { deckProblem, describeRecord, ILimitedDeckChoice, ILimitedEvent, ILimitedOpponent, LimitedKind, LimitedPresence, matchOpponent } from '@/app/_utils/limited';
import DifficultyToggle from './DifficultyToggle';
import InviteLink from './InviteLink';
import LimitedCardTile from './LimitedCardTile';
import TournamentPanel from './TournamentPanel';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface ILimitedPlayProps {
    event: ILimitedEvent;
    deck: ILimitedDeckChoice;
    isBusy: boolean;
    onPlayBot: (seat: number, difficulty: BotDifficulty) => void;
    onChallenge: (opponent: ILimitedOpponent) => void;
    onEndChallenge: (opponent: ILimitedOpponent) => void;

    /** Has the tournament match of whoever is in the seat decided without a game */
    onCallMatch: (seat: number) => void;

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

/**
 * Whom to play with the deck: a friend at the table, once they agree, or any of the bots, whenever the player likes. In a
 * tournament, the player's match comes first, and the other games are for fun.
 */
const LimitedPlay: React.FC<ILimitedPlayProps> = ({ event, deck, isBusy, onPlayBot, onChallenge, onEndChallenge, onCallMatch, onOpenLobby }) => {
    const [difficulty, setDifficulty] = useState(BotDifficulty.Hard);
    const problem = deckProblem(deck);
    const isDisabled = isBusy || problem != null;
    const { tournament } = event;
    const matched = matchOpponent(event);
    const people = event.opponents.filter((opponent) => !opponent.isBot && opponent !== matched);
    const bots = event.opponents.filter((opponent) => opponent.isBot && opponent !== matched);
    const hasBotSeat = event.opponents.some(({ isBot }) => isBot);
    const hasFreeSeat = event.opponents.length + 1 < event.options.players;
    // a bot's seat can be taken in a tournament too, before its first match
    const isJoinable = event.kind === LimitedKind.Sealed && (tournament ? hasBotSeat && tournament.rounds.length === 1 : hasBotSeat || hasFreeSeat);

    /** Asks a person for a game, accepts theirs, or takes the question back */
    const renderAsking = (opponent: ILimitedOpponent) => (opponent.challenge === 'sent' ? (
        <Button variant="outlined" disabled={isBusy} onClick={() => onEndChallenge(opponent)}>Asked {opponent.name}: take it back</Button>
    ) : (
        <Button variant="contained" sx={mainButtonSx} disabled={isDisabled} onClick={() => onChallenge(opponent)}>
            {opponent.challenge === 'received' ? 'Accept: play ' : 'Ask to play '}{opponent.name}
        </Button>
    ));
    const forFun = tournament ? ', for fun' : '';
    const notCounted = tournament ? ' This does not count for the tournament.' : '';
    const renderPresence = ({ name, presence }: ILimitedOpponent) => <Typography sx={{ ...hintSx, fontSize: '0.85rem' }}>{name} is {presenceNames[presence]}</Typography>;

    return (
        <>
            <Typography sx={{ ...panelSx, ...hintSx }} data-testid="limited-problem">
                {problem ? `Your deck is not ready. ${problem}` : 'Your deck is ready. After a game you come back here, and can change it before the next.'}
            </Typography>

            {tournament && (
                <TournamentPanel event={event} tournament={tournament} isBusy={isBusy} onCallMatch={onCallMatch}>
                    {matched && (
                        <Box sx={rowSx} data-testid="limited-match">
                            {matched.isBot ? (
                                <>
                                    <Button variant="contained" sx={mainButtonSx} disabled={isDisabled} onClick={() => onPlayBot(matched.seat, difficulty)}>Play your match: {matched.name}</Button>
                                    <DifficultyToggle value={difficulty} onChange={setDifficulty} />
                                </>
                            ) : (
                                <>
                                    {renderAsking(matched)}
                                    {renderPresence(matched)}
                                </>
                            )}
                        </Box>
                    )}
                </TournamentPanel>
            )}

            {people.length > 0 && (
                <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }} data-testid="limited-people">
                    <Box>
                        <Typography component="h2" sx={headingSx}>Play a friend{forFun}</Typography>
                        <Typography sx={hintSx}>They have to accept. Then the game starts for both of you.{notCounted}</Typography>
                    </Box>
                    <Box sx={cardGridSx('13rem')}>
                        {people.map((opponent) => (
                            <OpponentCard key={opponent.seat} opponent={opponent}>
                                {renderAsking(opponent)}
                                {renderPresence(opponent)}
                            </OpponentCard>
                        ))}
                    </Box>
                </Box>
            )}

            {bots.length > 0 && (
                <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                        <Box>
                            <Typography component="h2" sx={headingSx}>Play a bot{forFun}</Typography>
                            <Typography sx={hintSx}>
                                {event.kind === LimitedKind.Draft ? 'Each bot plays the deck it drafted at your table.' : 'Each bot plays a deck from six packs of its own.'}{notCounted}
                            </Typography>
                        </Box>
                        {!matched?.isBot && <DifficultyToggle value={difficulty} onChange={setDifficulty} />}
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
                {isJoinable && (
                    <Box sx={rowSx}>
                        <InviteLink event={event} />
                        <Typography sx={{ ...hintSx, flex: '1 1 12rem' }}>A friend can still join: they open six packs of their own, and take a {hasBotSeat ? 'bot\'s' : 'free'} seat.</Typography>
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
