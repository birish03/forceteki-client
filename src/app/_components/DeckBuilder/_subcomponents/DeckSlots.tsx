import React, { type PointerEvent, useState } from 'react';
import { Box } from '@mui/material';
import type { IDeckDraft, IDraftCard } from '@/app/_utils/deckBuilder/deckDraft';
import { cardName } from '@/app/_utils/deckBuilder/cardLibrary';
import type { IDeckStatus } from '@/app/_utils/deckBuilder/deckRules';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, draggableStyles, Palette } from '../deckBuilderStyles';
import type { DropArea, DropTarget, IOpenMenu, IPreview } from '../DeckBuilderTypes';
import CardFace from './CardFace';

interface IDeckSlotsProps {
    draft: IDeckDraft;
    status: IDeckStatus;
    draggedKeys: ReadonlySet<string>;

    /** The type of the card being dragged, to show where it can go */
    draggedType?: string;
    dropTarget: DropTarget | null;
    onPressCard: (event: PointerEvent, card: IDraftCard) => void;
    onOpenMenu: (menu: IOpenMenu) => void;
    onPreview: (preview: IPreview | null) => void;

    /** On a phone, where the cards need the room */
    isCompact: boolean;

    /** An empty place was clicked: show the cards that go in it */
    onFind: (type: 'leader' | 'base') => void;
}

/** The two leaders and the base, how big the deck is, and what it still needs */
const DeckSlots: React.FC<IDeckSlotsProps> = ({ draft, status, draggedKeys, draggedType, dropTarget, onPressCard, onOpenMenu, onPreview, isCompact, onFind }) => {
    const library = useCardLibrary();
    const [showDetails, setShowDetails] = useState(false);
    const over = status.count - status.minimum;
    const tallest = Math.max(1, ...status.costCurve);

    // ----------------Styles----------------//
    const styles = {
        row: {
            flex: 'none',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: isCompact ? '8px 12px' : '10px 14px',
            padding: '0 12px 10px',
            background: Palette.bar,
            borderBottom: `1px solid ${Palette.line}`,
            ...cardFaceStyles,
        },
        places: { display: 'flex', gap: '8px', flex: '1 1 190px', maxWidth: '330px' },
        place: {
            flex: '1 1 0',
            minWidth: 0,
            aspectRatio: '400 / 287',
            padding: 0,
            border: 'none',
            borderRadius: '6px',
            background: 'rgba(255, 255, 255, 0.05)',
            boxShadow: `inset 0 0 0 1px ${Palette.line}`,
            color: Palette.muted,
            font: 'inherit',
            fontSize: isCompact ? '13px' : '14px',
            cursor: 'pointer',
            transition: 'box-shadow 120ms',
            '&.filled': { ...draggableStyles, background: 'none', boxShadow: 'none' },
            '&.wanted': { boxShadow: `0 0 0 2px ${Palette.accent}`, color: Palette.ink },
            '&.over': { boxShadow: `0 0 0 5px ${Palette.accent}` },
            '&.dragged': { opacity: 0.3 },
            '&:focus-visible': { outline: `2px solid ${Palette.accent}`, outlineOffset: '2px' },
        },
        status: {
            flex: isCompact ? '1 1 120px' : '1 1 200px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            minWidth: 0,
            '& button': { border: 'none', background: 'none', padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', '&:focus-visible': { outline: `2px solid ${Palette.accent}`, outlineOffset: '3px' } },
            '& .count': { fontSize: isCompact ? '24px' : '30px', lineHeight: 1, fontWeight: 600, color: Palette.ink, fontVariantNumeric: 'tabular-nums', '& small': { fontSize: '16px', fontWeight: 400, color: Palette.muted } },
            '& .next': { fontSize: '14px', lineHeight: 1.25, marginTop: '4px', color: Palette.muted },
            '& .next.ready': { color: '#7ee08a' },
        },
        curve: {
            display: 'flex',
            alignItems: 'flex-end',
            gap: '3px',
            marginLeft: 'auto',
            '& div': { width: '15px', textAlign: 'center', fontSize: '13px', lineHeight: 1, color: Palette.muted },
            '& i': { display: 'block', marginBottom: '4px', borderRadius: '2px 2px 0 0', background: '#d9a51c', transition: 'height 260ms' },
        },
        details: { flexBasis: '100%', margin: 0, padding: '0 0 0 18px', color: Palette.ink, fontSize: '14px', lineHeight: 1.45, '& .note': { color: Palette.warning } },
    };

    const renderPlace = (area: DropArea, label: string, type: 'leader' | 'base', card: IDraftCard | null) => {
        const libraryCard = card && library.byId.get(card.cardId);
        const isOver = dropTarget?.type === 'base' ? area === 'base' : dropTarget?.type === 'leader' && area === `leader${dropTarget.index}`;
        const classes = [libraryCard && 'filled', draggedType === type && 'wanted', isOver && 'over', card && draggedKeys.has(card.key) && 'dragged'].filter(Boolean).join(' ');
        return (
            <Box
                key={area}
                component="button"
                type="button"
                sx={styles.place}
                className={classes}
                data-drop={area}
                data-card-key={card?.key}
                aria-label={libraryCard ? `${label}: ${cardName(libraryCard)}` : `${label}: choose one`}
                onPointerDown={(event: PointerEvent) => {
                    onPreview(null);
                    if (card) {
                        onPressCard(event, card);
                    }
                }}
                onPointerEnter={(event: PointerEvent) => card && event.pointerType === 'mouse' && event.buttons === 0 &&
                    onPreview({ cardId: card.cardId, rect: event.currentTarget.getBoundingClientRect() })}
                onPointerLeave={() => onPreview(null)}
                onClick={() => !card && onFind(type)}
                onContextMenu={(event: React.MouseEvent) => {
                    event.preventDefault();
                    if (card && (event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch') {
                        onOpenMenu({ cardId: card.cardId, draftCard: card, x: event.clientX, y: event.clientY });
                    }
                }}
                onKeyDown={(event: React.KeyboardEvent) => {
                    if (card && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        const rect = event.currentTarget.getBoundingClientRect();
                        onOpenMenu({ cardId: card.cardId, draftCard: card, x: rect.left + 24, y: rect.top + 24 });
                    }
                }}
            >
                {libraryCard ? <CardFace card={libraryCard} artId={draft.arts[libraryCard.id]} highlighted={draft.highlighted.includes(libraryCard.id)} /> : label}
            </Box>
        );
    };

    const details = [...status.problems, ...status.notes];

    return (
        <Box sx={styles.row}>
            <Box sx={styles.places}>
                {renderPlace('leader0', 'Leader', 'leader', draft.leaders[0])}
                {renderPlace('leader1', 'Leader', 'leader', draft.leaders[1])}
                {renderPlace('base', 'Base', 'base', draft.base)}
            </Box>
            <Box sx={styles.status}>
                <button type="button" aria-expanded={showDetails} disabled={details.length === 0} onClick={() => setShowDetails(!showDetails)}>
                    <div className="count" data-testid="deck-count">{status.count}<small> / {status.minimum}</small></div>
                    <div className={`next${status.problems.length === 0 ? ' ready' : ''}`}>
                        {status.problems[0] ?? (over > 0 ? `Playable. ${over} over the minimum` : 'Ready to play')}
                        {details.length > (status.problems.length > 0 ? 1 : 0) && !showDetails && <u style={{ marginLeft: 6 }}>{status.problems.length > 1 ? `and ${status.problems.length - 1} more` : 'Notes'}</u>}
                    </div>
                </button>
                {!isCompact && <Box sx={styles.curve} role="img" aria-label={`Cards by cost: ${status.costCurve.map((count, cost) => `${count} at ${cost}`).join(', ')}`}>
                    {status.costCurve.map((count, cost) => (
                        <div key={cost} title={`${count} ${count === 1 ? 'card' : 'cards'} at cost ${cost}${cost === 8 ? ' or more' : ''}`}>
                            <i style={{ height: Math.round((count / tallest) * 34) }} />{cost === 8 ? '8+' : cost}
                        </div>
                    ))}
                </Box>}
            </Box>
            {showDetails && details.length > 0 && (
                <Box component="ul" sx={styles.details}>
                    {status.problems.map((problem) => <li key={problem}>{problem}</li>)}
                    {status.notes.map((note) => <li key={note} className="note">{note}</li>)}
                </Box>
            )}
        </Box>
    );
};

export default DeckSlots;
