import React from 'react';
import { Box } from '@mui/material';
import { CardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { CardImageLocale, s3CardImageURL } from '@/app/_utils/s3Utils';
import { Palette } from '../DeckBuilder/deckBuilderStyles';
import { type ILockPickerProps, LockLength } from './ProfileTypes';

/** The picture lock: a few cards, of which some are picked in order. Picking one again takes it back. */
const LockPicker: React.FC<ILockPickerProps> = ({ cards, picks, onChange, isDisabled = false }) => {
    // ----------------Styles----------------//
    const styles = {
        grid: {
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '8px',
            '& button': {
                position: 'relative',
                height: 'auto',
                minWidth: 0,
                padding: 0,
                display: 'block',
                aspectRatio: '1 / 1',
                overflow: 'hidden',
                borderRadius: '10px',
                border: '2px solid transparent',
                background: '#1d2733',
                opacity: isDisabled ? 0.5 : 1,
                '&[aria-pressed="true"]': { borderColor: Palette.accent, background: '#1d2733' },
            },
            // the picture on the card, without its frame and text
            '& img': { position: 'absolute', left: '-14%', top: '-22%', width: '128%', height: 'auto', pointerEvents: 'none' },
            '& .name': {
                position: 'absolute',
                inset: 'auto 0 0',
                padding: '12px 4px 4px',
                background: 'linear-gradient(transparent, rgba(0, 0, 0, 0.85))',
                color: '#fff',
                fontSize: '12px',
                fontWeight: 600,
                lineHeight: 1.1,
                whiteSpace: 'normal',
            },
            '& .place': {
                position: 'absolute',
                right: '5px',
                top: '5px',
                width: '26px',
                height: '26px',
                display: 'grid',
                placeItems: 'center',
                borderRadius: '50%',
                background: Palette.accent,
                color: '#00131c',
                fontSize: '16px',
                fontWeight: 700,
            },
        },
    };

    return (
        <Box sx={styles.grid} role="group" aria-label={`Pick ${LockLength} cards in order`}>
            {cards.map((card) => {
                const place = picks.indexOf(card.id) + 1;
                return (
                    <button
                        key={card.id}
                        type="button"
                        aria-pressed={place > 0}
                        aria-label={place > 0 ? `${card.name}, picked as number ${place}` : card.name}
                        disabled={isDisabled || (place === 0 && picks.length >= LockLength)}
                        onClick={() => onChange(place > 0 ? picks.filter((pick) => pick !== card.id) : [...picks, card.id])}
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s3CardImageURL({ id: card.id, count: 1 }, CardImageLocale.English, CardStyle.Plain)} alt="" draggable={false} />
                        <span className="name">{card.name}</span>
                        {place > 0 && <span className="place">{place}</span>}
                    </button>
                );
            })}
        </Box>
    );
};

export default LockPicker;
