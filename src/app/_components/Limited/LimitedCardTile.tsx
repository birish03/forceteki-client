import React, { useRef, useState } from 'react';
import { Box, Portal, Typography } from '@mui/material';
import { CardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useCardImageLocale } from '@/app/_contexts/CardImageLocale.context';
import { useImageLoadStatus } from '@/app/_hooks/useImageLoadStatus';
import { ILimitedCard, LimitedCardType, LimitedPull } from '@/app/_utils/limited';
import { s3CardImageURL } from '@/app/_utils/s3Utils';
import { foilShineSx } from './packAnimations';

const rarityNames: Record<string, string> = { C: 'Common', U: 'Uncommon', R: 'Rare', L: 'Legendary', S: 'Special' };
const pullNames: Record<LimitedPull, string> = { [LimitedPull.Showcase]: 'Showcase', [LimitedPull.Prestige]: 'Prestige' };

interface ICardFaceProps {
    card: ILimitedCard;
}

/** The card's picture: its standard one if its alternate art is missing, or its text where there is none */
const CardFace: React.FC<ICardFaceProps> = ({ card }) => {
    const locale = useCardImageLocale();
    const url = s3CardImageURL({ id: card.id, count: 1, ...(card.art && { art: card.art }) }, locale, card.type === LimitedCardType.Leader ? CardStyle.PlainLeader : CardStyle.Plain);
    const { status, imgProps } = useImageLoadStatus(url);

    if (status === 'error' && card.art) {
        return <CardFace card={{ ...card, art: undefined }} />;
    }
    if (status === 'error') {
        return (
            <Box sx={{ position: 'absolute', inset: 0, padding: '0.4rem', overflow: 'hidden', backgroundColor: '#1d2733', color: 'white', textAlign: 'left' }}>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, lineHeight: 1.2 }}>{card.title}</Typography>
                {card.subtitle && <Typography sx={{ fontSize: '0.65rem' }}>{card.subtitle}</Typography>}
                <Typography sx={{ fontSize: '0.65rem', opacity: 0.8 }}>
                    {[`Cost ${card.cost}`, card.power != null && card.hp != null ? `${card.power}/${card.hp}` : null, ...card.aspects].filter(Boolean).join(', ')}
                </Typography>
                <Typography sx={{ fontSize: '0.6rem', marginTop: '0.25rem' }}>{card.text}</Typography>
            </Box>
        );
    }
    return (
        <Box
            component="img"
            {...imgProps}
            src={url}
            alt=""
            draggable={false}
            sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: status === 'loaded' ? 1 : 0, transition: 'opacity 0.15s' }}
        />
    );
};

const isLandscape = (card: ILimitedCard) => card.type === LimitedCardType.Leader || card.type === LimitedCardType.Base;

interface ILimitedCardTileProps {
    card: ILimitedCard;
    count?: number;

    /** How much more it costs with the deck's leader and base */
    penalty?: number;
    selected?: boolean;
    foil?: boolean;
    disabled?: boolean;

    /** What clicking it does, for screen readers and tests: `Take`, `Add to deck`, … */
    action?: string;
    width?: string;
    onClick?: () => void;
    onDoubleClick?: () => void;
}

/** A card to look at, click and enlarge: pointing at it shows it large beside it, and on a touch screen its corner does */
const LimitedCardTile: React.FC<ILimitedCardTileProps> = ({
    card, count = 1, penalty = 0, selected = false, foil = false, disabled = false, action, width = '100%', onClick, onDoubleClick,
}) => {
    const tile = useRef<HTMLDivElement | null>(null);
    const [previewLeft, setPreviewLeft] = useState<string | null>(null);

    const showPreview = () => {
        const rect = tile.current?.getBoundingClientRect();
        if (rect) {
            // on the side of the screen the card is not on
            setPreviewLeft(rect.left + rect.width / 2 < window.innerWidth / 2 ? 'auto' : '1rem');
        }
    };
    const hidePreview = () => setPreviewLeft(null);

    /** Only a mouse that moves asks for a card: one lying still where a new pack is dealt would cover it with its first card */
    const handlePointerMove = ({ pointerType, movementX, movementY }: React.PointerEvent) => {
        if (previewLeft == null && pointerType === 'mouse' && (movementX !== 0 || movementY !== 0)) {
            showPreview();
        }
    };
    const name = `${card.title}${card.subtitle ? `, ${card.subtitle}` : ''}`;
    const treatment = card.pull ? pullNames[card.pull] : foil ? 'Foil' : null;

    // ----------------Styles----------------//
    const styles = {
        tile: {
            position: 'relative',
            width,
            aspectRatio: isLandscape(card) ? '7 / 5' : '5 / 7',
            borderRadius: '6%',
            overflow: 'hidden',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            cursor: onClick && !disabled ? 'pointer' : 'default',
            outline: selected ? '3px solid var(--selection-green)' : 'none',
            opacity: disabled ? 0.5 : 1,
            transition: 'transform 0.12s',
            border: 0,
            padding: 0,
            '&:hover': onClick && !disabled ? { transform: 'translateY(-3px)' } : {},
            '&:focus-visible': { outline: '3px solid white' },
        },
        badge: {
            position: 'absolute',
            zIndex: 1,
            padding: '0 0.4rem',
            borderRadius: '8px',
            fontSize: '0.8rem',
            fontWeight: 700,
            lineHeight: 1.5,
            color: 'white',
            pointerEvents: 'none',
        },
        enlarge: {
            display: 'none',
            '@media (hover: none)': { display: 'block' },
            position: 'absolute',
            right: 2,
            bottom: 2,
            zIndex: 2,
            width: '1.9rem',
            height: '1.9rem',
            border: 0,
            borderRadius: '50%',
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            color: 'white',
            fontSize: '0.95rem',
        },
        preview: {
            position: 'fixed',
            top: '50%',
            left: previewLeft ?? 0,
            right: previewLeft === 'auto' ? '1rem' : 'auto',
            transform: 'translateY(-50%)',
            width: isLandscape(card) ? 'min(30rem, 90vw)' : 'min(22rem, 80vw)',
            aspectRatio: isLandscape(card) ? '7 / 5' : '5 / 7',
            borderRadius: '16px',
            overflow: 'hidden',
            zIndex: 1500,
            pointerEvents: 'none',
            boxShadow: '0 8px 40px rgba(0, 0, 0, 0.8)',
        },
    };

    return (
        <Box
            ref={tile}
            onPointerMove={handlePointerMove}
            onPointerLeave={hidePreview}
            sx={{ position: 'relative', width }}
        >
            <Box
                component="button"
                type="button"
                aria-label={action ? `${action} ${name}` : name}
                aria-pressed={onClick ? selected : undefined}
                title={`${name} (${[rarityNames[card.rarity], treatment].filter(Boolean).join(', ')})`}
                disabled={disabled}
                onClick={onClick}
                onDoubleClick={onDoubleClick}
                sx={{ ...styles.tile, width: '100%', display: 'block' }}
            >
                <CardFace card={card} />
                {treatment && <Box sx={foilShineSx} />}
                {treatment && (
                    <Box
                        sx={{
                            ...styles.badge,
                            bottom: 4,
                            left: 4,
                            color: '#1a1030',
                            background: card.pull ? 'linear-gradient(100deg, #ffe9a8, #ffc93c, #fff3cf)' : 'linear-gradient(100deg, #ffd9f5, #cfe6ff, #d8ffe4)',
                        }}
                    >
                        {treatment}
                    </Box>
                )}
                {count > 1 && <Box sx={{ ...styles.badge, top: 4, left: 4, backgroundColor: 'rgba(0, 0, 0, 0.8)' }}>×{count}</Box>}
                {penalty > 0 && <Box sx={{ ...styles.badge, top: 4, right: 4, backgroundColor: 'rgba(190, 40, 40, 0.9)' }}>+{penalty}</Box>}
            </Box>
            <Box
                component="button"
                type="button"
                aria-label={`Enlarge ${name}`}
                onClick={() => (previewLeft == null ? showPreview() : hidePreview())}
                sx={styles.enlarge}
            >
                ⤢
            </Box>
            {previewLeft != null && (
                <Portal>
                    <Box sx={styles.preview} data-testid="card-preview"><CardFace card={card} /></Box>
                </Portal>
            )}
        </Box>
    );
};

export default LimitedCardTile;
