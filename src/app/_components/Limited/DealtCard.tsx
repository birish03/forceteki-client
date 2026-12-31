import React from 'react';
import { Box } from '@mui/material';
import { ILimitedCard, LimitedCardType } from '@/app/_utils/limited';
import { s3ImageURL } from '@/app/_utils/s3Utils';
import LimitedCardTile from './LimitedCardTile';
import { dealtSx, pullGlowSx, turnedOverSx } from './packAnimations';

interface IDealtCardProps {
    card: ILimitedCard;
    foil?: boolean;
    width?: string;

    /** How many cards are dealt before it */
    order: number;

    /** The one the player waits for */
    isLast?: boolean;
}

/** A card coming out of a pack: dealt face down and turned over. Leaders and bases have no back, so they come face up */
const DealtCard: React.FC<IDealtCardProps> = ({ card, foil, width = '100%', order, isLast = false }) => {
    const hasBack = card.type !== LimitedCardType.Leader && card.type !== LimitedCardType.Base;
    const tile = <LimitedCardTile card={card} foil={foil} />;
    const glowSx = pullGlowSx(card, order, isLast);

    return (
        <Box sx={{ width, perspective: '900px', ...dealtSx(order, isLast) }}>
            {hasBack ? (
                <Box sx={{ position: 'relative', transformStyle: 'preserve-3d', ...turnedOverSx(order, isLast) }}>
                    <Box sx={{ backfaceVisibility: 'hidden', ...glowSx }}>{tile}</Box>
                    <Box
                        sx={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: '6%',
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                            background: `#16202c url(${s3ImageURL('game/swu-cardback.webp')}) center / cover`,
                        }}
                    />
                </Box>
            ) : <Box sx={card.pull ? glowSx : undefined}>{tile}</Box>}
        </Box>
    );
};

export default DealtCard;
