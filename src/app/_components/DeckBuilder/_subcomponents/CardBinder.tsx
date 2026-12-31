import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useCardImageLocale } from '@/app/_contexts/CardImageLocale.context';
import { cardName, type IBinderSlot, isLandscape, libraryCardImageURL } from '@/app/_utils/deckBuilder/cardLibrary';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, draggableStyles, Palette, smallButton } from '../deckBuilderStyles';
import type { ILibraryCardActions } from '../DeckBuilderTypes';
import { prefersReducedMotion } from '../flyCard';
import CardFace from './CardFace';

interface ICardBinderProps extends ILibraryCardActions {
    setCode: string;
    onSetChange: (setCode: string) => void;
    pulled: ReadonlySet<string>;
    highlighted: ReadonlySet<string>;
    arts: Record<string, string>;
}

/** A binder page holds nine cards, as the ones on a shelf do */
const PocketsPerPage = 9;
const PageRatio = (3 * 287) / (3 * 400);

/** Pages closer together than this can't be read, so a narrow binder shows one at a time */
const MinPageWidth = 270;
const TurnMs = 520;

interface ITurn {
    from: number;
    to: number;
}

/** A set as a card binder: its cards in number order, nine to a page, with pages that turn */
const CardBinder: React.FC<ICardBinderProps> = ({ setCode, onSetChange, pulled, highlighted, arts, onPress, onPull, onOpenMenu, onPreview }) => {
    const library = useCardLibrary();
    const locale = useCardImageLocale();
    const set = library.sets.find((candidate) => candidate.code === setCode) ?? library.sets[0];
    const stageRef = useRef<HTMLDivElement>(null);
    const [stage, setStage] = useState({ width: 0, height: 0 });

    // the first pocket in sight, so that the same cards stay in sight when the binder goes from one page to two
    const [firstPocket, setFirstPocket] = useState(0);
    const [turn, setTurn] = useState<ITurn | null>(null);

    useEffect(() => {
        const element = stageRef.current;
        if (!element) {
            return;
        }
        const observer = new ResizeObserver(() => setStage({ width: element.clientWidth, height: element.clientHeight }));
        observer.observe(element);
        setStage({ width: element.clientWidth, height: element.clientHeight });
        return () => observer.disconnect();
    }, []);

    const pageCount = Math.max(1, Math.ceil(set.slots.length / PocketsPerPage));
    const pagesInView = stage.width >= MinPageWidth * 2 && stage.width / Math.max(1, stage.height) > 1 ? 2 : 1;
    const lastOpening = Math.floor((pageCount - 1) / pagesInView) * pagesInView;
    const page = Math.min(lastOpening, Math.floor(firstPocket / PocketsPerPage / pagesInView) * pagesInView);
    const pageWidth = Math.max(0, Math.min((stage.width - 12) / pagesInView, (stage.height - 8) * PageRatio));

    const goTo = useCallback((next: number) => {
        const to = Math.max(0, Math.min(lastOpening, next));
        if (to === page || turn) {
            return;
        }
        setFirstPocket(to * PocketsPerPage);
        onPreview(null);
        if (!prefersReducedMotion()) {
            setTurn({ from: page, to });
        }
    }, [lastOpening, onPreview, page, turn]);

    // the turn also ends by the clock: a browser may skip the animation's end, such as in a tab in the background
    useEffect(() => {
        if (turn) {
            const timer = window.setTimeout(() => setTurn(null), TurnMs + 40);
            return () => window.clearTimeout(timer);
        }
    }, [turn]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const isBusy = event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
                (event.target instanceof HTMLElement && event.target.closest('input, textarea, [role="dialog"], [role="menu"], [role="listbox"], [role="combobox"], [role="slider"]'));
            if (!isBusy && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                goTo(page + (event.key === 'ArrowRight' ? pagesInView : -pagesInView));
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [goTo, page, pagesInView]);

    // the pages a turn away are fetched ahead, so that a turning page isn't blank
    useEffect(() => {
        const nearby = [
            ...set.slots.slice(Math.max(0, page - pagesInView) * PocketsPerPage, page * PocketsPerPage),
            ...set.slots.slice((page + pagesInView) * PocketsPerPage, (page + pagesInView * 2) * PocketsPerPage),
        ];
        for (const { card, number } of nearby) {
            if (card) {
                new Image().src = libraryCardImageURL(library, card, { locale, artId: arts[card.id], printing: { set: set.code, number } });
            }
        }
    }, [arts, library, locale, page, pagesInView, set]);

    /** A quick sideways swipe turns the page; a finger that rests picks a card up instead (`useCardDrag`) */
    const swipe = useRef<{ x: number; y: number; at: number } | null>(null);
    const endSwipe = (event: React.PointerEvent) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start || event.pointerType !== 'touch' || event.timeStamp - start.at > 500) {
            return;
        }
        const distance = event.clientX - start.x;
        if (Math.abs(distance) > 45 && Math.abs(distance) > Math.abs(event.clientY - start.y) * 1.5) {
            goTo(page + (distance < 0 ? pagesInView : -pagesInView));
        }
    };

    // ----------------Styles----------------//
    const styles = {
        sets: {
            flex: 'none',
            display: 'flex',
            gap: '4px',
            padding: '10px 12px 0',
            background: Palette.bar,
            overflowX: 'auto',
            scrollbarWidth: 'none',
            '& button': { ...smallButton, flex: 'none', padding: '0 8px', borderRadius: '8px 8px 0 0', height: '38px' },
        },
        binder: {
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            background: `linear-gradient(${Palette.binder}, #15181d)`,
            touchAction: 'pan-y',
        },
        title: { flex: 'none', margin: 0, padding: '10px 14px 4px', fontSize: '17px', fontWeight: 600, color: Palette.ink, '& span': { color: Palette.muted, fontWeight: 400, fontSize: '14px' } },
        stage: { flex: 1, minHeight: 0, margin: '4px 8px', display: 'grid', placeItems: 'center', overflow: 'hidden', perspective: '2200px' },
        spread: {
            position: 'relative',
            ...cardFaceStyles,
            '& .page': {
                position: 'absolute',
                top: 0,
                height: '100%',
                display: 'grid',
                gridTemplate: 'repeat(3, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr))',
                gap: '6px',
                padding: '8px',
                borderRadius: '6px',
                background: '#17191e',
                boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.07)',
            },
            '& .leaf': {
                position: 'absolute',
                top: 0,
                height: '100%',
                transformStyle: 'preserve-3d',
                zIndex: 2,
                '& .page': { inset: 0, width: '100%', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' },
                '& .back': { transform: 'rotateY(180deg)' },
            },
            '& .pocket': {
                position: 'relative',
                minWidth: 0,
                minHeight: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: '5px',
                background: Palette.pocket,
                boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.09)',
                color: Palette.muted,
                fontSize: '13px',
                '& button': {
                    width: '100%',
                    padding: 0,
                    border: 'none',
                    background: 'none',
                    transition: 'transform 140ms',
                    aspectRatio: '287 / 400',
                    maxHeight: '100%',
                    ...draggableStyles,
                    '&.landscape': { aspectRatio: '400 / 287' },
                    '@media (hover: hover)': { '&:hover': { transform: 'translateY(-3px) scale(1.03)' } },
                    '&.pulled': { opacity: 0.16 },
                },
                // the shine of the plastic pocket over the card
                '&::after': {
                    content: '""',
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'inherit',
                    pointerEvents: 'none',
                    background: 'linear-gradient(115deg, rgba(255,255,255,0.1), rgba(255,255,255,0) 32%, rgba(255,255,255,0) 72%, rgba(255,255,255,0.05))',
                },
                '& .out': { position: 'absolute', padding: '2px 8px', borderRadius: '10px', background: 'rgba(8, 14, 21, 0.85)', color: Palette.ink, pointerEvents: 'none' },
            },
        },
        controls: {
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '6px 12px 12px',
            color: Palette.muted,
            fontSize: '14px',
            '& button': { ...smallButton, height: '44px', width: '52px' },
            '& input': { flex: 1, minWidth: 0, accentColor: Palette.accent, height: '32px' },
            '& output': { minWidth: '92px', textAlign: 'center' },
        },
    };

    const renderPocket = (slot: IBinderSlot | undefined, index: number) => {
        const card = slot?.card;
        if (!slot || !card) {
            return <div key={index} className="pocket">{slot?.number}</div>;
        }
        const isPulled = pulled.has(card.id);
        const printing = { set: set.code, number: slot.number };
        return (
            <div key={index} className="pocket">
                <button
                    type="button"
                    className={[isLandscape(card) && 'landscape', isPulled && 'pulled'].filter(Boolean).join(' ')}
                    data-library-card={card.id}
                    aria-label={`${slot.number}. ${cardName(card)}${isPulled ? ', in your deck' : ''}`}
                    onPointerDown={(event) => {
                        onPreview(null);
                        onPress(event, card);
                    }}
                    onPointerEnter={(event) => event.pointerType === 'mouse' && event.buttons === 0 && onPreview({ cardId: card.id, printing, rect: event.currentTarget.getBoundingClientRect() })}
                    onPointerLeave={() => onPreview(null)}
                    onContextMenu={(event) => {
                        event.preventDefault();
                        if ((event.nativeEvent as PointerEvent).pointerType !== 'touch') {
                            onOpenMenu({ cardId: card.id, x: event.clientX, y: event.clientY });
                        }
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onPull(card, event.currentTarget);
                        }
                    }}
                >
                    <CardFace card={card} printing={printing} artId={arts[card.id]} highlighted={highlighted.has(card.id)} />
                </button>
                {isPulled && <span className="out">In deck</span>}
            </div>
        );
    };

    const renderPage = (number: number, className = 'page', style: React.CSSProperties = {}) => (
        <div key={className} className={className} style={style}>
            {number < pageCount && Array.from({ length: PocketsPerPage }, (_, index) => renderPocket(set.slots[number * PocketsPerPage + index], index))}
        </div>
    );

    // While a page turns, the pages it uncovers and those it will cover lie flat, and one leaf turns over them with the page
    // that leaves on one face and the page that arrives on the other
    const forward = turn ? turn.to > turn.from : true;
    const renderTurn = ({ from, to }: ITurn) => {
        const animation = (name: string) => `${name} ${TurnMs}ms cubic-bezier(0.45, 0.05, 0.3, 1) both`;
        if (pagesInView === 1) {
            // one page: it swings off to the left over the next one, or back on from there
            return (
                <>
                    {renderPage(forward ? to : from, 'page flat', { left: 0, width: pageWidth })}
                    <div className="leaf" style={{ left: 0, width: pageWidth, transformOrigin: 'left center', animation: animation(forward ? 'binderTurnOver' : 'binderTurnBack') }}>
                        {renderPage(forward ? from : to, 'page front')}
                    </div>
                </>
            );
        }
        return (
            <>
                {renderPage(forward ? from : to, 'page left', { left: 0, width: pageWidth })}
                {renderPage(forward ? to + 1 : from + 1, 'page right', { left: pageWidth, width: pageWidth })}
                <div className="leaf" style={{ left: pageWidth, width: pageWidth, transformOrigin: 'left center', animation: animation(forward ? 'binderTurnOver' : 'binderTurnBack') }}>
                    {renderPage(forward ? from + 1 : to + 1, 'page front')}
                    {renderPage(forward ? to : from, 'page back')}
                </div>
            </>
        );
    };

    return (
        <>
            <Box sx={styles.sets} role="tablist" aria-label="Sets">
                {library.sets.map(({ code, name }) => (
                    <button
                        key={code}
                        type="button"
                        role="tab"
                        title={name}
                        aria-selected={code === set.code}
                        onClick={() => {
                            setTurn(null);
                            setFirstPocket(0);
                            onSetChange(code);
                        }}
                    >
                        {code}
                    </button>
                ))}
            </Box>
            <Box
                sx={styles.binder}
                data-testid="card-binder"
                onPointerDown={(event) => {
                    swipe.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
                }}
                onPointerUp={endSwipe}
            >
                <Box component="h2" sx={styles.title}>{set.name} {!set.released && <span>not released yet</span>}</Box>
                <Box ref={stageRef} sx={styles.stage}>
                    <Box
                        sx={{
                            ...styles.spread,
                            '@keyframes binderTurnOver': { from: { transform: 'rotateY(0deg)' }, to: { transform: 'rotateY(-180deg)' } },
                            '@keyframes binderTurnBack': { from: { transform: 'rotateY(-180deg)' }, to: { transform: 'rotateY(0deg)' } },
                        }}
                        style={{ width: pageWidth * pagesInView, height: pageWidth / PageRatio, transformStyle: 'preserve-3d' }}
                    >
                        {turn && turn.to === page ? renderTurn(turn) : (
                            <>
                                {renderPage(page, 'page left', { left: 0, width: pageWidth })}
                                {pagesInView === 2 && renderPage(page + 1, 'page right', { left: pageWidth, width: pageWidth })}
                            </>
                        )}
                    </Box>
                </Box>
                <Box sx={styles.controls}>
                    <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => goTo(page - pagesInView)}><ChevronLeftIcon /></button>
                    <input
                        type="range"
                        aria-label="Page"
                        min={0}
                        max={lastOpening}
                        step={pagesInView}
                        value={page}
                        onChange={(event) => {
                            setTurn(null);
                            setFirstPocket(Number(event.target.value) * PocketsPerPage);
                        }}
                    />
                    <output>{page * PocketsPerPage + 1}–{Math.min(set.slots.length, (page + pagesInView) * PocketsPerPage)} of {set.slots.length}</output>
                    <button type="button" aria-label="Next page" disabled={page >= lastOpening} onClick={() => goTo(page + pagesInView)}><ChevronRightIcon /></button>
                </Box>
            </Box>
        </>
    );
};

export default CardBinder;
