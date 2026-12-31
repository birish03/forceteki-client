import React, { type PointerEvent, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Box } from '@mui/material';
import type { IDeckDraft, IDraftCard, IPile } from '@/app/_utils/deckBuilder/deckDraft';
import { cardName } from '@/app/_utils/deckBuilder/cardLibrary';
import { cardSizeOf, hasHeader, PileHeader, pileRect, PileStep, TableMargin } from '@/app/_utils/deckBuilder/tableLayout';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, draggableStyles, Palette } from '../deckBuilderStyles';
import type { DropTarget, IOpenMenu, IPreview } from '../DeckBuilderTypes';
import CardFace from './CardFace';

interface ICardTableProps {
    draft: IDeckDraft;
    zoom: number;
    scrollerRef: RefObject<HTMLDivElement>;
    selected: ReadonlySet<string>;
    draggedKeys: ReadonlySet<string>;

    /** Cards that were just dropped: they are where they belong at once, rather than gliding there */
    settledKeys: ReadonlySet<string>;
    dropTarget: DropTarget | null;
    onPressCard: (event: PointerEvent, card: IDraftCard) => void;
    onPressPile: (event: PointerEvent, pile: IPile, onTap: () => void) => void;
    onSelect: (keys: string[]) => void;
    onRenamePile: (pileId: string, name: string) => void;
    onOpenMenu: (menu: IOpenMenu) => void;
    onPreview: (preview: IPreview | null) => void;
}

const MiddleButton = 1;

/** How far the pointer moves before a press on the mat moves the table */
const PanDistance = 4;

interface IMarquee {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The play mat: every pulled card where the player left it. Cards are laid out in table units, times the zoom. */
const CardTable: React.FC<ICardTableProps> = ({
    draft, zoom, scrollerRef, selected, draggedKeys, settledKeys, dropTarget, onPressCard, onPressPile, onSelect, onRenamePile, onOpenMenu, onPreview,
}) => {
    const library = useCardLibrary();
    const matRef = useRef<HTMLDivElement>(null);
    const [marquee, setMarquee] = useState<IMarquee | null>(null);
    const [isPanning, setIsPanning] = useState(false);
    const [renaming, setRenaming] = useState<string | null>(null);
    const highlighted = useMemo(() => new Set(draft.highlighted), [draft.highlighted]);

    const rects = useMemo(() => draft.piles.map((pile) => pileRect(pile, library)), [draft.piles, library]);
    const extent = {
        width: Math.max(0, ...rects.map((rect) => rect.x + rect.width)) + TableMargin,
        height: Math.max(0, ...rects.map((rect) => rect.y + rect.height)) + 120,
    };

    // drawn in one flat list, in an order that never changes, so a card moved to another pile glides there
    const cards = useMemo(() => draft.piles
        .flatMap((pile, pileIndex) => pile.cards.map((card, index) => ({ card, pile, pileIndex, index })))
        .sort((a, b) => a.card.key.localeCompare(b.card.key)), [draft.piles]);

    const stopFollowing = useRef<(() => void) | null>(null);
    useEffect(() => () => stopFollowing.current?.(), []);

    /** Follows the pointer that was pressed until it is let go */
    const follow = (pressed: PointerEvent, onMove: (move: globalThis.PointerEvent) => void, onEnd: (wasLetGo: boolean) => void) => {
        stopFollowing.current?.();
        const move = (event: globalThis.PointerEvent) => event.pointerId === pressed.pointerId && onMove(event);
        const stop = (wasLetGo: boolean) => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', cancel);
            stopFollowing.current = null;
            onEnd(wasLetGo);
        };
        const up = (event: globalThis.PointerEvent) => event.pointerId === pressed.pointerId && stop(true);
        const cancel = (event: globalThis.PointerEvent) => event.pointerId === pressed.pointerId && stop(false);
        stopFollowing.current = () => stop(false);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
    };

    /** Moves the table along with the pointer, as when dragging a map */
    const pan = (event: PointerEvent, onClick?: () => void) => {
        const scroller = scrollerRef.current;
        if (!scroller) {
            return;
        }
        const from = { x: event.clientX + scroller.scrollLeft, y: event.clientY + scroller.scrollTop };
        let hasMoved = false;
        onPreview(null);
        follow(event, (move) => {
            hasMoved ||= Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) >= PanDistance;
            // the browser scrolls for a finger, which then ends the press
            if (hasMoved && event.pointerType !== 'touch') {
                setIsPanning(true);
                scroller.scrollTo(from.x - move.clientX, from.y - move.clientY);
            }
        }, (wasLetGo) => {
            setIsPanning(false);
            if (wasLetGo && !hasMoved) {
                onClick?.();
            }
        });
    };

    /** Selects the cards the pointer is dragged over, besides those selected already */
    const startMarquee = (event: PointerEvent) => {
        const toMat = (pointer: { clientX: number; clientY: number }) => {
            const mat = matRef.current?.getBoundingClientRect();
            return { x: (pointer.clientX - (mat?.left ?? 0)) / zoom, y: (pointer.clientY - (mat?.top ?? 0)) / zoom };
        };
        const start = toMat(event);
        const before = [...selected];
        follow(event, (move) => {
            const end = toMat(move);
            const area = { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
            setMarquee(area);
            onSelect([...before, ...draft.piles.flatMap((pile) => pile.cards.filter((card, index) => {
                const size = cardSizeOf(library.byId.get(card.cardId));
                const top = pile.y + index * PileStep;
                // of a card with others on it, only the strip that shows
                const height = index < pile.cards.length - 1 ? PileStep : size.height;
                return pile.x < area.x + area.width && pile.x + size.width > area.x && top < area.y + area.height && top + height > area.y;
            }).map((card) => card.key))]);
        }, () => setMarquee(null));
    };

    /** A press on the bare mat: dragging moves the table, or with Shift selects cards, and a click lets go of the selected ones */
    const pressMat = (event: PointerEvent) => {
        if (event.button !== 0 || event.target !== event.currentTarget) {
            return;
        }
        if (event.pointerType !== 'touch') {
            event.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
        }
        if (event.shiftKey) {
            startMarquee(event);
        } else {
            pan(event, () => onSelect([]));
        }
    };

    // ----------------Styles----------------//
    const styles = {
        scroller: {
            position: 'relative',
            // the cards' layers count among themselves only: with many piles they would rise above menus and dialogs
            isolation: 'isolate',
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
            cursor: isPanning ? 'grabbing' : 'grab',
            ...(isPanning ? { '& *': { cursor: 'grabbing !important' } } : {}),
            overscrollBehavior: 'contain',
            background: `radial-gradient(ellipse at 50% 30%, ${Palette.mat}, ${Palette.matEdge} 85%)`,
            boxShadow: 'inset 0 0 40px rgba(0, 0, 0, 0.45)',
        },
        mat: {
            position: 'relative',
            minWidth: '100%',
            minHeight: '100%',
            ...cardFaceStyles,
            '& .tableCard': {
                position: 'absolute',
                left: 0,
                top: 0,
                padding: 0,
                border: 'none',
                background: 'none',
                transition: 'transform 340ms cubic-bezier(0.2, 0.8, 0.25, 1), opacity 120ms',
                filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55))',
                ...draggableStyles,
                '&.settled': { transition: 'none' },
                '&.dragged': { opacity: 0.25 },
                '&.selected .cardFace': { boxShadow: `0 0 0 3px ${Palette.accent}` },
                '&.pulse .cardFace': { animation: 'deckBuilderPulse 700ms ease-out 2' },
            },
            '@keyframes deckBuilderPulse': {
                '0%': { boxShadow: `0 0 0 0 ${Palette.accent}` },
                '100%': { boxShadow: '0 0 0 18px rgba(0, 186, 255, 0)' },
            },
            '& .pileHeader': {
                position: 'absolute',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                height: `${PileHeader - 5}px`,
                padding: '0 7px',
                borderRadius: '6px',
                border: 'none',
                background: 'rgba(8, 14, 21, 0.78)',
                color: Palette.ink,
                font: 'inherit',
                fontSize: '13px',
                fontWeight: 600,
                transition: 'transform 340ms cubic-bezier(0.2, 0.8, 0.25, 1)',
                left: 0,
                top: 0,
                ...draggableStyles,
                '&.settled': { transition: 'none' },
                '& .name': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                '& .unnamed': { color: Palette.muted, fontWeight: 400 },
                '& input': { width: '100%', border: 'none', outline: 'none', background: 'none', color: 'inherit', font: 'inherit', fontSize: '16px', padding: 0, userSelect: 'text' },
            },
            '& .dropPile': {
                position: 'absolute',
                borderRadius: '10px',
                boxShadow: `0 0 0 3px ${Palette.accent}`,
                pointerEvents: 'none',
                zIndex: 100001,
            },
            '& .dropLine': { position: 'absolute', height: '4px', borderRadius: '2px', background: Palette.accent, pointerEvents: 'none', zIndex: 100001 },
            '& .marquee': {
                position: 'absolute',
                border: `1px solid ${Palette.accent}`,
                background: 'rgba(0, 186, 255, 0.14)',
                pointerEvents: 'none',
                zIndex: 100002,
            },
            '@media (prefers-reduced-motion: reduce)': { '& .tableCard, & .pileHeader': { transition: 'none' } },
        },
        empty: {
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            textAlign: 'center',
            color: Palette.muted,
            fontSize: '16px',
            lineHeight: 1.5,
            pointerEvents: 'none',
        },
    };

    const targetIndex = dropTarget?.type === 'pile' ? draft.piles.findIndex((pile) => pile.id === dropTarget.pileId) : -1;
    const targetRect = targetIndex === -1 ? null : rects[targetIndex];

    return (
        <Box
            ref={scrollerRef}
            sx={styles.scroller}
            data-drop="table"
            data-testid="card-table"
            onPointerDown={(event) => event.button === MiddleButton && pan(event)}
            // the browser would start its own scrolling with the wheel button
            onMouseDown={(event) => event.button === MiddleButton && event.preventDefault()}
        >
            <Box
                ref={matRef}
                sx={styles.mat}
                style={{ width: extent.width * zoom, height: extent.height * zoom }}
                onPointerDown={pressMat}
            >
                {cards.map(({ card, pile, pileIndex, index }) => {
                    const libraryCard = library.byId.get(card.cardId);
                    if (!libraryCard) {
                        return null;
                    }
                    const size = cardSizeOf(libraryCard);
                    const classes = [
                        'tableCard',
                        settledKeys.has(card.key) && 'settled',
                        draggedKeys.has(card.key) && 'dragged',
                        selected.has(card.key) && 'selected',
                    ].filter(Boolean).join(' ');
                    return (
                        <button
                            key={card.key}
                            type="button"
                            className={classes}
                            data-card-key={card.key}
                            aria-label={`${cardName(libraryCard)}${pile.name ? `, in ${pile.name}` : ''}`}
                            style={{
                                width: size.width * zoom,
                                height: size.height * zoom,
                                zIndex: pileIndex * 200 + index + 1,
                                transform: `translate(${pile.x * zoom}px, ${(pile.y + index * PileStep) * zoom}px)`,
                            }}
                            onPointerDown={(event) => {
                                onPreview(null);
                                onPressCard(event, card);
                            }}
                            onPointerEnter={(event) => event.pointerType === 'mouse' && event.buttons === 0 &&
                                onPreview({ cardId: card.cardId, rect: event.currentTarget.getBoundingClientRect() })}
                            onPointerLeave={() => onPreview(null)}
                            onContextMenu={(event) => {
                                event.preventDefault();
                                // a long touch opens the menu when the finger lifts
                                if ((event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch') {
                                    onOpenMenu({ cardId: card.cardId, draftCard: card, x: event.clientX, y: event.clientY });
                                }
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    const rect = event.currentTarget.getBoundingClientRect();
                                    onOpenMenu({ cardId: card.cardId, draftCard: card, x: rect.left + 24, y: rect.top + 24 });
                                }
                            }}
                        >
                            <CardFace card={libraryCard} artId={draft.arts[card.cardId]} highlighted={highlighted.has(card.cardId)} />
                        </button>
                    );
                })}

                {draft.piles.map((pile, index) => hasHeader(pile) && (
                    <div
                        key={pile.id}
                        className={`pileHeader${pile.cards.some((card) => settledKeys.has(card.key)) ? ' settled' : ''}`}
                        data-pile={pile.name || 'Pile'}
                        role="button"
                        tabIndex={0}
                        aria-label={`${pile.name || 'Unnamed pile'}, ${pile.cards.length} cards. Press Enter to rename.`}
                        style={{
                            width: Math.max(rects[index].width * zoom, 84),
                            transform: `translate(${pile.x * zoom}px, ${pile.y * zoom - PileHeader + 2}px)`,
                            zIndex: index * 200 + 199,
                        }}
                        onPointerDown={(event) => renaming !== pile.id && onPressPile(event, pile, () => setRenaming(pile.id))}
                        onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && setRenaming(pile.id)}
                    >
                        {renaming === pile.id ? (
                            <input
                                autoFocus
                                aria-label="Pile name"
                                defaultValue={pile.name}
                                maxLength={30}
                                onFocus={(event) => event.target.select()}
                                onBlur={(event) => {
                                    onRenamePile(pile.id, event.target.value);
                                    setRenaming(null);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        event.currentTarget.blur();
                                    }
                                }}
                            />
                        ) : (
                            <span className={`name${pile.name ? '' : ' unnamed'}`}>{pile.name || 'Name this'}</span>
                        )}
                        <span>{pile.cards.length}</span>
                    </div>
                ))}

                {targetRect && dropTarget?.type === 'pile' && (
                    <>
                        <div
                            className="dropPile"
                            style={{ left: targetRect.x * zoom - 5, top: targetRect.y * zoom - 5, width: targetRect.width * zoom + 10, height: targetRect.height * zoom + 10 }}
                        />
                        {dropTarget.index < draft.piles[targetIndex].cards.length && (
                            <div
                                className="dropLine"
                                style={{ left: targetRect.x * zoom, top: (targetRect.y + dropTarget.index * PileStep) * zoom - 2, width: targetRect.width * zoom }}
                            />
                        )}
                    </>
                )}
                {marquee && (
                    <div
                        className="marquee"
                        style={{ left: marquee.x * zoom, top: marquee.y * zoom, width: marquee.width * zoom, height: marquee.height * zoom }}
                    />
                )}
            </Box>
            {draft.piles.length === 0 && (
                <Box sx={styles.empty}>
                    <span>
                        Pull every card that looks good, and prune later.<br />
                        Drag cards here, or tap one to pull it.
                        <Box component="small" sx={{ display: 'none', marginTop: '14px', fontSize: '14px', '@media (hover: hover)': { display: 'block' } }}>
                            Drag the empty table to look around it, or hold Shift and drag to select cards.
                        </Box>
                    </span>
                </Box>
            )}
        </Box>
    );
};

export default CardTable;
