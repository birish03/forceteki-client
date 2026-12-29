import React, { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ILimitedEvent } from '@/app/_utils/limited';
import LimitedCardTile from './LimitedCardTile';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface ISealedOpeningProps {
    event: ILimitedEvent;
    onDone: () => void;
}

/** The player's six boosters, opened one at a time */
const SealedOpening: React.FC<ISealedOpeningProps> = ({ event, onDone }) => {
    const [index, setIndex] = useState(0);
    const boosters = event.boosters ?? [];
    const booster = boosters[index];
    const isLast = index >= boosters.length - 1;

    if (!booster) {
        return null;
    }
    return (
        <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                <Box>
                    <Typography component="h2" sx={headingSx}>Pack {index + 1} of {boosters.length}</Typography>
                    <Typography sx={hintSx}>The outlined card is the foil. All of it goes into your pool.</Typography>
                </Box>
                <Box sx={rowSx}>
                    {!isLast && <Button variant="outlined" onClick={onDone}>Open the rest</Button>}
                    <Button variant="contained" sx={mainButtonSx} onClick={() => (isLast ? onDone() : setIndex(index + 1))}>
                        {isLast ? 'Build my deck' : 'Open next pack'}
                    </Button>
                </Box>
            </Box>
            <Box sx={rowSx}>
                <LimitedCardTile card={booster.leader} width="12rem" />
                <LimitedCardTile card={booster.base} width="12rem" />
            </Box>
            <Box sx={cardGridSx('8.5rem')}>
                {/* the rare first: it is what a player looks for */}
                {booster.cards.map((card, position) => ({ card, position })).reverse().map(({ card, position }) => (
                    <LimitedCardTile key={`${index}-${position}`} card={card} foil={position === booster.foilIndex} />
                ))}
            </Box>
        </Box>
    );
};

export default SealedOpening;
