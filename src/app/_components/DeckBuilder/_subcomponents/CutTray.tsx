import React, { type PointerEvent, useState } from 'react';
import { Box } from '@mui/material';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { cardName, isLandscape } from '@/app/_utils/deckBuilder/cardLibrary';
import type { IDeckDraft, IDraftCard } from '@/app/_utils/deckBuilder/deckDraft';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, draggableStyles, Palette, smallButton } from '../deckBuilderStyles';
import type { IOpenMenu, IPreview } from '../DeckBuilderTypes';
import CardFace from './CardFace';

interface ICutTrayProps {
    draft: IDeckDraft;
    draggedKeys: ReadonlySet<string>;
    isTarget: boolean;

    /** Whether a card that could be cut is being dragged */
    isWanted: boolean;
    onPressCard: (event: PointerEvent, card: IDraftCard) => void;
    onOpenMenu: (menu: IOpenMenu) => void;
    onPreview: (preview: IPreview | null) => void;
    onEmpty: () => void;
}

/** The cards pruned from the deck, kept within reach in case one is wanted back */
const CutTray: React.FC<ICutTrayProps> = ({ draft, draggedKeys, isTarget, isWanted, onPressCard, onOpenMenu, onPreview, onEmpty }) => {
    const library = useCardLibrary();
    const [isOpen, setIsOpen] = useState(false);

    // ----------------Styles----------------//
    const styles = {
        tray: {
            flex: 'none',
            background: isTarget ? '#4a2020' : isWanted ? '#2b1c1f' : Palette.bar,
            borderTop: `${isWanted ? 2 : 1}px ${isWanted ? 'dashed' : 'solid'} ${isWanted ? Palette.cut : Palette.line}`,
            transition: 'background 140ms',
        },
        bar: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            minHeight: isWanted ? '68px' : '48px',
            transition: 'min-height 160ms',
            padding: '0 12px',
            color: Palette.ink,
            fontSize: '15px',
            fontWeight: 600,
            '& > svg': { color: Palette.cut, fontSize: '20px' },
            '& button': smallButton,
        },
        cards: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            padding: '4px 12px 12px',
            ...cardFaceStyles,
            '& button': { flex: 'none', width: '78px', aspectRatio: '287 / 400', padding: 0, border: 'none', background: 'none', ...draggableStyles, '&.landscape': { width: '109px', aspectRatio: '400 / 287' }, '&.dragged': { opacity: 0.3 } },
        },
    };

    return (
        <Box sx={styles.tray} data-drop="cut" data-testid="cut-tray">
            <Box sx={styles.bar}>
                <ContentCutIcon /> {isWanted ? 'Drop here to cut' : `Cut (${draft.cut.length})`}
                {draft.cut.length > 0 && !isWanted && (
                    <>
                        <button type="button" style={{ marginLeft: 'auto' }} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
                            {isOpen ? <ExpandMoreIcon /> : <ExpandLessIcon />} {isOpen ? 'Hide' : 'Show'}
                        </button>
                        {isOpen && <button type="button" onClick={onEmpty}>Empty</button>}
                    </>
                )}
            </Box>
            {isOpen && draft.cut.length > 0 && (
                <Box sx={styles.cards}>
                    {[...draft.cut].reverse().map((card) => {
                        const libraryCard = library.byId.get(card.cardId);
                        return libraryCard && (
                            <button
                                key={card.key}
                                type="button"
                                className={[isLandscape(libraryCard) && 'landscape', draggedKeys.has(card.key) && 'dragged'].filter(Boolean).join(' ')}
                                data-card-key={card.key}
                                aria-label={`${cardName(libraryCard)}, cut`}
                                onPointerDown={(event) => {
                                    onPreview(null);
                                    onPressCard(event, card);
                                }}
                                onPointerEnter={(event) => event.pointerType === 'mouse' && event.buttons === 0 && onPreview({ cardId: card.cardId, rect: event.currentTarget.getBoundingClientRect() })}
                                onPointerLeave={() => onPreview(null)}
                                onContextMenu={(event) => {
                                    event.preventDefault();
                                    if ((event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch') {
                                        onOpenMenu({ cardId: card.cardId, draftCard: card, x: event.clientX, y: event.clientY });
                                    }
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                        event.preventDefault();
                                        const rect = event.currentTarget.getBoundingClientRect();
                                        onOpenMenu({ cardId: card.cardId, draftCard: card, x: rect.left, y: rect.top });
                                    }
                                }}
                            >
                                <CardFace card={libraryCard} artId={draft.arts[card.cardId]} highlighted={draft.highlighted.includes(card.cardId)} />
                            </button>
                        );
                    })}
                </Box>
            )}
        </Box>
    );
};

export default CutTray;
