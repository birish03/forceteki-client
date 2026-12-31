import React, { type PointerEvent } from 'react';
import { Box } from '@mui/material';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import { cardName, isLandscape } from '@/app/_utils/deckBuilder/cardLibrary';
import type { IDeckDraft, IDraftCard } from '@/app/_utils/deckBuilder/deckDraft';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, draggableStyles, Palette, smallButton } from '../deckBuilderStyles';
import { type IOpenMenu, type IPreview, SideTray } from '../DeckBuilderTypes';
import CardFace from './CardFace';

interface ISideTraysProps {
    draft: IDeckDraft;
    draggedKeys: ReadonlySet<string>;

    /** The trays being shown with their cards */
    open: SideTray[];
    onOpenChange: (open: SideTray[]) => void;

    /** The tray a card is held over */
    target: SideTray | null;

    /** The trays that would take what is being dragged */
    wanted: SideTray[];

    /** On a narrow page one tray opens at a time, over the full width */
    isCompact: boolean;
    onPressCard: (event: PointerEvent, card: IDraftCard) => void;
    onOpenMenu: (menu: IOpenMenu) => void;
    onPreview: (preview: IPreview | null) => void;
    onEmptyCut: () => void;
}

const trays = {
    [SideTray.Cut]: { name: 'Cut', drop: 'Drop here to cut', icon: <ContentCutIcon />, colour: Palette.cut, wantedBackground: '#2b1c1f', targetBackground: '#4a2020', hint: '' },
    [SideTray.Drawer]: { name: 'Drawer', drop: 'Drop here to set aside', icon: <Inventory2Icon />, colour: Palette.drawer, wantedBackground: '#1a2923', targetBackground: '#1f4434', hint: 'Cards you may swap in later. They are kept with the deck, but aren\'t played.' },
};

/** Under the table: the cut cards on the left, and on the right a drawer for cards to swap in later */
const SideTrays: React.FC<ISideTraysProps> = ({ draft, draggedKeys, open, onOpenChange, target, wanted, isCompact, onPressCard, onOpenMenu, onPreview, onEmptyCut }) => {
    const library = useCardLibrary();

    // ----------------Styles----------------//
    const styles = {
        trays: { flex: 'none', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', background: Palette.bar, borderTop: `1px solid ${Palette.line}` },
        bar: {
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            minHeight: wanted.length > 0 ? '68px' : '48px',
            transition: 'min-height 160ms, background 140ms',
            padding: '0 12px',
            color: Palette.ink,
            fontSize: '15px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            '& > svg': { flex: 'none', fontSize: '20px' },
            '& button': smallButton,
        },
        cards: {
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            padding: '4px 12px 12px',
            transition: 'background 140ms',
            ...cardFaceStyles,
            '& button': { flex: 'none', width: '78px', aspectRatio: '287 / 400', padding: 0, border: 'none', background: 'none', ...draggableStyles, '&.landscape': { width: '109px', aspectRatio: '400 / 287' }, '&.dragged': { opacity: 0.3 } },
            '& p': { margin: 0, color: Palette.muted, fontSize: '14px', lineHeight: 1.35 },
        },
    };

    const order = [SideTray.Cut, SideTray.Drawer];
    const isShown = (tray: SideTray) => open.includes(tray) && (tray === SideTray.Drawer || draft.cut.length > 0);
    const toggle = (tray: SideTray) => onOpenChange(isShown(tray) ? open.filter((other) => other !== tray) : [...(isCompact ? [] : open.filter((other) => other !== tray)), tray]);
    const lookOf = (tray: SideTray): React.CSSProperties => ({
        gridColumn: isCompact ? undefined : order.indexOf(tray) + 1,
        background: target === tray ? trays[tray].targetBackground : wanted.includes(tray) ? trays[tray].wantedBackground : undefined,
        borderLeft: tray === SideTray.Drawer ? `1px solid ${Palette.line}` : undefined,
    });

    return (
        <Box sx={styles.trays}>
            {order.map((tray) => {
                const { name, drop, icon, colour } = trays[tray];
                const isWanted = wanted.includes(tray);
                const count = draft[tray].length;
                return (
                    <Box
                        key={tray}
                        sx={{ ...styles.bar, '& > svg': { ...styles.bar['& > svg'], color: colour } }}
                        style={{ ...lookOf(tray), boxShadow: isWanted ? `inset 0 0 0 2px ${target === tray ? colour : Palette.line}` : undefined }}
                        data-drop={tray}
                        data-testid={`${tray}-tray`}
                    >
                        {icon} {isWanted ? drop : `${name} (${count})`}
                        {!isWanted && (count > 0 || tray === SideTray.Drawer) && (
                            <button type="button" style={{ marginLeft: 'auto' }} aria-expanded={isShown(tray)} aria-label={`${isShown(tray) ? 'Hide' : 'Show'} the ${tray === SideTray.Cut ? 'cut cards' : 'drawer'}`} onClick={() => toggle(tray)}>
                                {isShown(tray) ? <ExpandMoreIcon /> : <ExpandLessIcon />}{!isCompact && (isShown(tray) ? ' Hide' : ' Show')}
                            </button>
                        )}
                        {!isWanted && tray === SideTray.Cut && isShown(tray) && <button type="button" onClick={onEmptyCut}>Empty</button>}
                    </Box>
                );
            })}
            {order.filter(isShown).map((tray) => (
                <Box
                    key={tray}
                    sx={styles.cards}
                    style={{ ...lookOf(tray), gridRow: 2, ...(isCompact ? { gridColumn: '1 / -1', borderLeft: undefined } : {}) }}
                    data-drop={tray}
                    data-testid={`${tray}-cards`}
                >
                    {draft[tray].length === 0 && <p>{trays[tray].hint}</p>}
                    {[...draft[tray]].reverse().map((card) => {
                        const libraryCard = library.byId.get(card.cardId);
                        return libraryCard && (
                            <button
                                key={card.key}
                                type="button"
                                className={[isLandscape(libraryCard) && 'landscape', draggedKeys.has(card.key) && 'dragged'].filter(Boolean).join(' ')}
                                data-card-key={card.key}
                                aria-label={`${cardName(libraryCard)}, ${tray === SideTray.Cut ? 'cut' : 'in the drawer'}`}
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
            ))}
        </Box>
    );
};

export default SideTrays;
