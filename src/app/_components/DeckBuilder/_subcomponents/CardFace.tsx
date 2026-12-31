import React, { memo, useEffect, useState } from 'react';
import { useCardImageLocale } from '@/app/_contexts/CardImageLocale.context';
import { cardName, isLandscape, libraryCardImageURL } from '@/app/_utils/deckBuilder/cardLibrary';
import { useCardLibrary } from '../CardLibraryContext';
import type { ICardFaceProps } from '../DeckBuilderTypes';

/** A card's image, filling its parent; what the card says in its place when there is no image of it yet */
const CardFace: React.FC<ICardFaceProps> = ({ card, artId, printing, unitSide, highlighted, children }) => {
    const library = useCardLibrary();
    const locale = useCardImageLocale();
    const [isMissing, setIsMissing] = useState(false);
    const url = libraryCardImageURL(library, card, { locale, artId, printing, unitSide });

    useEffect(() => setIsMissing(false), [url]);

    return (
        <span className={`cardFace${isLandscape(card) && !unitSide ? ' landscape' : ''}${highlighted ? ' highlighted' : ''}`}>
            {isMissing ? (
                <span className="cardFaceText">
                    {cardName(card)}
                    <span>{card.cost !== undefined && `Cost ${card.cost}. `}{card.text}</span>
                </span>
            ) : (
                // the images are served in the size they are shown in, so Next has nothing to add
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={cardName(card)} loading="lazy" decoding="async" draggable={false} onError={() => setIsMissing(true)} />
            )}
            {children}
        </span>
    );
};

export default memo(CardFace);
