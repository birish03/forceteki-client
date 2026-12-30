import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ILimitedEvent, ILimitedOpponent, LimitedPresence, matchOpponent } from '@/app/_utils/limited';
import { mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface IChallengeBannerProps {
    event: ILimitedEvent;
    isBusy: boolean;

    /** What the deck still needs before it can be played, if anything */
    problem: string | null;
    onAccept: (opponent: ILimitedOpponent) => void;
    onEnd: (opponent: ILimitedOpponent) => void;
}

/** The games friends have asked this player for, and the one they have asked for, on top of the page until they are settled */
const ChallengeBanner: React.FC<IChallengeBannerProps> = ({ event, isBusy, problem, onAccept, onEnd }) => {
    const waiting = event.opponents.filter(({ challenge }) => challenge != null);

    return waiting.map((opponent) => {
        const isReceived = opponent.challenge === 'received';
        const isMatch = opponent === matchOpponent(event);
        const answer = opponent.presence === LimitedPresence.Playing ? 'They are in another game now, and will see this after it.' : 'The game starts once they accept.';
        return (
            <Box
                key={opponent.seat}
                role="status"
                sx={{ ...panelSx, ...rowSx, justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'rgba(12, 44, 68, 0.96)', borderColor: '#2a86c8' }}
            >
                <Box>
                    <Typography sx={{ margin: 0, fontWeight: 700 }}>{isReceived ? `${opponent.name} ${isMatch ? 'is ready for your match' : 'wants to play you'}` : `You asked ${opponent.name} for ${isMatch ? 'your match' : 'a game'}`}</Typography>
                    <Typography sx={{ margin: 0, fontSize: '0.9rem', opacity: 0.85 }}>
                        {isReceived ? problem ? `Finish your deck first. ${problem}` : 'Your deck is ready.' : answer}
                    </Typography>
                </Box>
                <Box sx={rowSx}>
                    {isReceived && (
                        <Button variant="contained" sx={mainButtonSx} disabled={isBusy || problem != null} onClick={() => onAccept(opponent)}>Play {opponent.name}</Button>
                    )}
                    <Button variant="outlined" disabled={isBusy} onClick={() => onEnd(opponent)}>{isReceived ? 'Not now' : 'Take it back'}</Button>
                </Box>
            </Box>
        );
    });
};

export default ChallengeBanner;
