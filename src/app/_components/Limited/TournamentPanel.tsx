import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ILimitedEvent, ITournament, ITournamentMatch, joinNames, matchOpponent, MatchUps, nameAt, ownMatch, roundName } from '@/app/_utils/limited';
import { headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface ITournamentPanelProps {
    event: ILimitedEvent;
    tournament: ITournament;
    isBusy: boolean;

    /** Has the match of whoever is in the seat decided without a game */
    onCallMatch: (seat: number) => void;

    /** What the player does to play their match, if they have one to play */
    children: React.ReactNode;
}

interface IMatchBoxProps {
    event: ILimitedEvent;

    /** Undefined for one whose players are not known yet */
    match?: ITournamentMatch;
}

/** The two players of a match, and who won it */
const MatchBox: React.FC<IMatchBoxProps> = ({ event, match }) => {
    const isOwn = match?.seats.includes(0) ?? false;
    const nameOf = (seat: number | null | undefined) => (seat === undefined ? '…' : seat === null ? 'no opponent' : nameAt(event, seat));

    return (
        <Box
            data-testid="tournament-match"
            sx={{
                padding: '0.35rem 0.6rem',
                borderRadius: '8px',
                border: isOwn ? '1px solid #2a86c8' : '1px solid rgba(255, 255, 255, 0.25)',
                backgroundColor: isOwn ? 'rgba(31, 111, 168, 0.35)' : 'rgba(255, 255, 255, 0.05)',
            }}
        >
            {[0, 1].map((place) => {
                const seat = match?.seats[place];
                const hasWon = match?.winner != null && match.winner === seat;
                const hasLost = match?.winner != null && !hasWon;
                return (
                    <Box key={place} sx={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontWeight: hasWon ? 700 : 400, opacity: hasLost || seat == null ? 0.6 : 1 }}>
                        <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{nameOf(seat)}</Box>
                        {hasWon && match?.seats[1] != null && <Box component="span" sx={{ color: '#8fe08f' }}>won</Box>}
                    </Box>
                );
            })}
            {match?.isPlaying && <Typography sx={{ margin: 0, fontSize: '0.8rem', color: '#ffd54a' }}>playing now</Typography>}
            {match?.isDecided && match.winner == null && <Typography sx={{ margin: 0, fontSize: '0.8rem', opacity: 0.8 }}>a draw</Typography>}
        </Box>
    );
};

function describeEnd(event: ILimitedEvent, { champions }: ITournament): string {
    const what = event.options.matches === MatchUps.Bracket ? 'the bracket' : 'the tournament';
    if (!champions.includes(0)) {
        return champions.length > 1
            ? `${joinNames(champions.map((seat) => nameAt(event, seat)))} share first place.`
            : `${nameAt(event, champions[0])} has won ${what}.`;
    }
    const others = champions.filter((seat) => seat !== 0).map((seat) => nameAt(event, seat));
    return others.length > 0 ? `You share first place with ${joinNames(others)}!` : `You have won ${what}!`;
}

/** How this player stands in the round, and whom it waits for */
function describeOwnRound(event: ILimitedEvent, { rounds }: ITournament): string {
    const match = ownMatch(event);
    const opponent = matchOpponent(event);
    if (opponent) {
        return `Your match: ${opponent.name}.`;
    }
    const awaited = rounds[rounds.length - 1].filter(({ isDecided }) => !isDecided)
        .flatMap(({ seats }) => seats.filter((seat) => event.opponents.some((other) => other.seat === seat && !other.isBot)));
    const waiting = awaited.length > 0 ? ` The round is over once ${joinNames(awaited.map((seat) => nameAt(event, seat ?? 0)))} ${awaited.length > 1 ? 'have' : 'has'} played.` : '';
    const against = match?.seats.find((seat) => seat !== 0);
    if (!match) {
        return `You are out of the bracket.${waiting}`;
    }
    if (against == null) {
        return `You have no opponent this round, which counts as a win.${waiting}`;
    }
    const result = match.winner == null ? 'You drew with' : match.winner === 0 ? 'You beat' : 'You lost to';
    return `${result} ${nameAt(event, against)}.${waiting}`;
}

/** The Swiss rounds or the bracket: the player's own match first, then everyone's, and the standings */
const TournamentPanel: React.FC<ITournamentPanelProps> = ({ event, tournament, isBusy, onCallMatch, children }) => {
    const { rounds, roundCount, standings, champions } = tournament;
    const { matches } = event.options;
    const isBracket = matches === MatchUps.Bracket;
    const isOver = champions.length > 0;
    const callable = rounds[rounds.length - 1].filter(({ canCall }) => canCall);
    // a bracket is shown up to its final, with the places nobody has reached yet
    const firstRound = rounds[0].length;
    const shownRounds: (ITournamentMatch | undefined)[][] = isBracket
        ? Array.from({ length: roundCount }, (_, round) => rounds[round] ?? Array(firstRound / 2 ** round).fill(undefined))
        : rounds;

    return (
        <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.9rem' }} data-testid="limited-tournament">
            <Box>
                <Typography component="h2" sx={headingSx}>
                    {isBracket ? 'Bracket' : 'Swiss'}{isOver ? '' : `: ${roundName(rounds.length - 1, roundCount, matches)}`}
                </Typography>
                <Typography sx={isOver ? { margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#ffd54a' } : hintSx} role="status">
                    {isOver ? describeEnd(event, tournament) : describeOwnRound(event, tournament)}
                </Typography>
            </Box>
            {children}
            {callable.map(({ seats: [first, second] }) => {
                const others = [first, second].filter((seat): seat is number => seat != null && seat !== 0).map((seat) => nameAt(event, seat));
                const isOwn = first === 0 || second === 0;
                return (
                    <Box key={first} sx={rowSx}>
                        <Typography sx={hintSx}>{isOwn ? `${others[0]} has been away for a while.` : `Nobody has come to play ${others.join(' against ')} for a while.`}</Typography>
                        <Button variant="outlined" disabled={isBusy} onClick={() => onCallMatch(first)}>{isOwn ? 'Take the win' : 'Go on without it'}</Button>
                    </Box>
                );
            })}
            <Box sx={{ display: 'flex', gap: '1rem', overflowX: 'auto', paddingBottom: '0.25rem' }}>
                {shownRounds.map((round, index) => (
                    <Box key={index} sx={{ flex: '1 0 10rem', maxWidth: '20rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <Typography component="h3" sx={{ margin: 0, fontSize: '0.95rem', fontWeight: 600 }}>{roundName(index, roundCount, matches)}</Typography>
                        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem', justifyContent: isBracket ? 'space-around' : 'flex-start' }}>
                            {round.map((match, place) => <MatchBox key={place} event={event} match={match} />)}
                        </Box>
                    </Box>
                ))}
            </Box>
            {!isBracket && (
                <Box component="table" aria-label="Standings" sx={{ borderCollapse: 'collapse', width: 'min(100%, 28rem)', '& td, & th': { padding: '0.25rem 0.6rem 0.25rem 0', textAlign: 'left' } }}>
                    <Box component="thead">
                        <Box component="tr" sx={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.7)' }}>
                            <th scope="col">Place</th><th scope="col">Player</th><th scope="col">Points</th><th scope="col">Won, lost{standings.some(({ draws }) => draws > 0) ? ', drawn' : ''}</th>
                        </Box>
                    </Box>
                    <tbody>
                        {standings.map(({ seat, place, points, wins, losses, draws }) => (
                            <Box component="tr" key={seat} sx={{ fontWeight: seat === 0 ? 700 : 400, borderTop: '1px solid rgba(255, 255, 255, 0.15)' }}>
                                <td>{place}</td><td>{nameAt(event, seat)}</td><td>{points}</td><td>{[wins, losses, ...(draws > 0 ? [draws] : [])].join(' – ')}</td>
                            </Box>
                        ))}
                    </tbody>
                </Box>
            )}
        </Box>
    );
};

export default TournamentPanel;
