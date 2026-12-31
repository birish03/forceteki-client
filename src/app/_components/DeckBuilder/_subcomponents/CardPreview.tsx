import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { isLandscape } from '@/app/_utils/deckBuilder/cardLibrary';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles } from '../deckBuilderStyles';
import type { IPreview } from '../DeckBuilderTypes';
import CardFace from './CardFace';

const PreviewDelayMs = 380;
const PreviewWidth = 287;
const LandscapePreviewWidth = 400;
const Gap = 14;

/** The end of a row in the list: the card's aspects and numbers */
const RowDetails = 180;

/** The card a mouse rests on, big enough to read, beside the card itself */
const CardPreview: React.FC<{ preview: IPreview | null; arts: Record<string, string> }> = ({ preview, arts }) => {
    const library = useCardLibrary();
    const [shown, setShown] = useState<IPreview | null>(null);

    useEffect(() => {
        setShown(null);
        const timer = preview ? window.setTimeout(() => setShown(preview), PreviewDelayMs) : undefined;
        return () => window.clearTimeout(timer);
    }, [preview]);

    const card = shown && library.byId.get(shown.cardId);
    if (!shown || !card) {
        return null;
    }
    const width = isLandscape(card) ? LandscapePreviewWidth : PreviewWidth;
    const height = isLandscape(card) ? PreviewWidth : LandscapePreviewWidth;
    // beside the card where there is room, else the side with the most of it
    const roomRight = window.innerWidth - shown.rect.right;
    const roomBeside = Math.max(roomRight, shown.rect.left) >= width + Gap * 2;
    // a row of the list may be as wide as the page: then between its name and its details
    const left = !roomBeside ? shown.rect.right - width - RowDetails : roomRight >= width + Gap * 2 || roomRight >= shown.rect.left ? shown.rect.right + Gap : shown.rect.left - width - Gap;
    const top = shown.rect.top + shown.rect.height / 2 - height / 2;

    return (
        <Box
            sx={{ position: 'fixed', zIndex: 1250, pointerEvents: 'none', filter: 'drop-shadow(0 16px 30px rgba(0, 0, 0, 0.75))', ...cardFaceStyles }}
            style={{
                width,
                height,
                left: Math.max(8, Math.min(window.innerWidth - width - 8, left)),
                top: Math.max(8, Math.min(window.innerHeight - height - 8, top)),
            }}
        >
            <CardFace card={card} printing={shown.printing} artId={arts[card.id]} />
        </Box>
    );
};

export default CardPreview;
