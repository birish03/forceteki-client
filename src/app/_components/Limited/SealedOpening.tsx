import React, { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { ILimitedEvent, joinNames, LimitedPull } from '@/app/_utils/limited';
import BoosterPack from './BoosterPack';
import DealtCard from './DealtCard';
import { cardGridSx, headingSx, hintSx, mainButtonSx, panelSx, rowSx } from './limitedStyles';

interface ISealedOpeningProps {
    event: ILimitedEvent;
    onDone: () => void;
}

/** The player's six boosters, torn open one at a time: a click on the first, and "Open next pack" after that */
const SealedOpening: React.FC<ISealedOpeningProps> = ({ event, onDone }) => {
    const [index, setIndex] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const boosters = event.boosters ?? [];
    const booster = boosters[index];
    const isLast = index >= boosters.length - 1;
    const label = `pack ${index + 1} of ${boosters.length}`;

    if (!booster) {
        return null;
    }
    const openNext = () => {
        setIndex(index + 1);
        setIsOpen(false);
    };
    const pulls = [booster.leader, ...booster.cards].flatMap(({ pull, title }) => (pull === LimitedPull.Showcase ? `a Showcase ${title}` : pull ? `a Prestige ${title}` : []));
    const openedHint = pulls.length > 0 ? `You found ${joinNames(pulls)}! All of it goes into your pool.` : 'All of it goes into your pool, the shiny foil too.';
    // the leader and the base are dealt first
    const dealtBefore = 2;

    return (
        <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', gap: '0.9rem', overflow: 'hidden' }}>
            <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                <Box>
                    <Typography component="h2" sx={headingSx}>Pack {index + 1} of {boosters.length}</Typography>
                    <Typography sx={hintSx}>{isOpen ? openedHint : 'Click the pack to tear it open.'}</Typography>
                </Box>
                <Box sx={rowSx}>
                    {!isLast && <Button variant="outlined" onClick={onDone}>Skip to my deck</Button>}
                    {isOpen && (
                        <Button variant="contained" sx={mainButtonSx} onClick={isLast ? onDone : openNext}>
                            {isLast ? 'Build my deck' : 'Open next pack'}
                        </Button>
                    )}
                </Box>
            </Box>
            {!isOpen && (
                <BoosterPack key={index} set={event.set} setName={event.setName} label={label} opensItself={index > 0} onOpened={() => setIsOpen(true)} />
            )}
            {isOpen && (
                <>
                    <Box sx={rowSx}>
                        <DealtCard card={booster.leader} width="12rem" order={0} />
                        <DealtCard card={booster.base} width="12rem" order={1} />
                    </Box>
                    <Box sx={cardGridSx('8.5rem')}>
                        {/* the rare lies first, as it is what a player looks for, and is turned over last */}
                        {booster.cards.map((card, position) => ({ card, position })).reverse().map(({ card, position }) => (
                            <DealtCard
                                key={position}
                                card={card}
                                foil={position === booster.foilIndex}
                                order={dealtBefore + position}
                                isLast={position === booster.cards.length - 1}
                            />
                        ))}
                    </Box>
                </>
            )}
        </Box>
    );
};

export default SealedOpening;
