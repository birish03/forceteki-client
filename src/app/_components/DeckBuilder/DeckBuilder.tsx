'use client';
import React, { type PointerEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Snackbar, useMediaQuery } from '@mui/material';
import ViewColumnIcon from '@mui/icons-material/ViewColumn';
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import CloseFullscreenIcon from '@mui/icons-material/CloseFullscreen';
import { useRouter } from 'next/navigation';
import { useCardImageLocale } from '@/app/_contexts/CardImageLocale.context';
import { type IActiveDrag, type IPoint, useCardDrag } from '@/app/_hooks/useCardDrag';
import { useDraftHistory } from '@/app/_hooks/useDraftHistory';
import { describeKeptBoth, useDraftSaving } from '@/app/_hooks/useDraftSaving';
import { fetchDeckData } from '@/app/_utils/fetchDeckData';
import { cardName, fetchCardLibraryAsync, type ICardLibrary, type ILibraryCard, isLandscape, libraryCardImageURL } from '@/app/_utils/deckBuilder/cardLibrary';
import { type ICardFilters, NoFilters } from '@/app/_utils/deckBuilder/cardSearch';
import {
    chooseArt, createDraft, deckCards, defaultTargetFor, type DropTarget, findDraftCard, hasRoomFor, type IDeckDraft, type IDraftCard, movePile, placeCards, pullCard,
    removeCards, renamePile, TidyBy, tidyTable, toggleHighlight,
} from '@/app/_utils/deckBuilder/deckDraft';
import { fromDecklist, type IDecklist, toDecklist } from '@/app/_utils/deckBuilder/decklist';
import { deckStatusOf, providedAspects } from '@/app/_utils/deckBuilder/deckRules';
import { deleteDeck, type ISyncResult, syncDecksAsync } from '@/app/_utils/deckBuilder/deckSync';
import { loadCurrentDraft, loadDrafts, loadView, saveDraft, saveView } from '@/app/_utils/deckBuilder/draftStorage';
import { chooseDeckToPlay } from '@/app/_utils/deckBuilder/playableDecks';
import { getStoredNickname } from '@/app/_utils/selfHosted';
import { cardSizeOf, findPileAt, PileStep } from '@/app/_utils/deckBuilder/tableLayout';
import { randomUUID } from '@/app/_utils/randomUUID';
import { CardLibraryProvider } from './CardLibraryContext';
import { cardFaceStyles, messageStyles, Palette, smallButton } from './deckBuilderStyles';
import { CardsView, type DragPayload, type DropArea, type IDeckBuilderView, type IOpenMenu, type IPreview, PanelMode, ResultLayout, SideTray } from './DeckBuilderTypes';
import { flyCard } from './flyCard';
import CardBinder from './_subcomponents/CardBinder';
import CardFace from './_subcomponents/CardFace';
import CardMenu from './_subcomponents/CardMenu';
import CardPreview from './_subcomponents/CardPreview';
import CardSearch from './_subcomponents/CardSearch';
import CardTable from './_subcomponents/CardTable';
import DeckSlots from './_subcomponents/DeckSlots';
import DeckToolbar from './_subcomponents/DeckToolbar';
import SideTrays from './_subcomponents/SideTrays';
import ProfileDialog from '../Profile/ProfileDialog';

const DefaultView: IDeckBuilderView = {
    mode: PanelMode.Split,
    split: 54,
    zoom: 1,
    cardsView: CardsView.Search,
    resultLayout: ResultLayout.Grid,
    binderSet: '',
    cutOpen: false,
    drawerOpen: false,
};
const NewDeckName = 'New deck';
const SplitRange = { min: 28, max: 74 };

/** How long to wait for what was changed on another device before showing what this browser has */
const SyncWaitMs = 3000;

/** How many cards of a dragged pile are drawn under the pointer */
const MaxGhostCards = 10;
const NoKeys: ReadonlySet<string> = new Set();

/** A card on its way to its place: from where, and as which image */
interface IFlight {
    key: string;
    from: DOMRect;
    imageURL: string;
}

/**
 * The deck builder: on the left the table, with every card pulled so far, and on the right every card there is, to search or
 * to flip through set by set. Cards are pulled first and pruned afterwards, as when building a deck from real binders.
 */
const DeckBuilder: React.FC = () => {
    const [library, setLibrary] = useState<ICardLibrary | null>(null);
    const [synced, setSynced] = useState<ISyncResult | null>(null);
    const [hasFailed, setHasFailed] = useState(false);

    const load = useCallback(async () => {
        setHasFailed(false);
        try {
            const waiting = new Promise<null>((resolve) => window.setTimeout(resolve, SyncWaitMs, null));
            const syncing = syncDecksAsync().catch((error) => {
                console.error('Deck builder: could not sync the decks', error);
                return null;
            });
            const [cards, result] = await Promise.all([fetchCardLibraryAsync(), Promise.race([syncing, waiting])]);
            setSynced(result);
            setLibrary(cards);
        } catch (error) {
            console.error('Deck builder: could not load the cards', error);
            setHasFailed(true);
        }
    }, []);
    useEffect(() => void load(), [load]);

    if (!library) {
        return (
            <Box
                sx={{ height: '100dvh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: '14px', padding: '24px', textAlign: 'center', background: Palette.matEdge, color: Palette.ink, fontSize: '17px', '& button, & a': { ...smallButton, textDecoration: 'none' } }}
                role="status"
            >
                {hasFailed ? 'The cards couldn\'t be loaded. The game server may be restarting.' : 'Getting the cards out…'}
                {hasFailed && <button type="button" onClick={load}>Try again</button>}
            </Box>
        );
    }
    return (
        <CardLibraryProvider value={library}>
            <DeckBuilderTable library={library} synced={synced} />
        </CardLibraryProvider>
    );
};

interface IDeckBuilderTableProps {
    library: ICardLibrary;

    /** What bringing the decks up to date came to, if there is a profile and the server answered in time */
    synced: ISyncResult | null;
}

const DeckBuilderTable: React.FC<IDeckBuilderTableProps> = ({ library, synced }) => {
    const router = useRouter();
    const locale = useCardImageLocale();
    const isNarrow = useMediaQuery('(max-width: 640px)');
    const history = useDraftHistory(() => loadCurrentDraft(library, NewDeckName));
    const { draft, getDraft, change, undo, redo, open, canUndo, canRedo } = history;
    const [view, setView] = useState<IDeckBuilderView>(() => loadView({ ...DefaultView, zoom: isNarrow ? 0.75 : DefaultView.zoom }));
    const [filters, setFilters] = useState<ICardFilters>(NoFilters);
    const [selected, setSelected] = useState<ReadonlySet<string>>(NoKeys);
    const [settled, setSettled] = useState<ReadonlySet<string>>(NoKeys);
    const [menu, setMenu] = useState<IOpenMenu | null>(null);
    const [preview, setPreview] = useState<IPreview | null>(null);
    const [message, setMessage] = useState<string | null>(() => (synced?.keptBoth.length ? describeKeptBoth(synced.keptBoth) : null));
    const [isProfileOpen, setIsProfileOpen] = useState(false);

    const pageRef = useRef<HTMLDivElement>(null);
    const scrollerRef = useRef<HTMLDivElement>(null);
    const ghostRef = useRef<HTMLDivElement>(null);
    const flights = useRef<IFlight[]>([]);

    const changeView = (next: Partial<IDeckBuilderView>) => setView((current) => ({ ...current, ...next }));
    useEffect(() => saveView(view), [view]);

    const saveState = useDraftSaving(library, history, setMessage);

    const status = useMemo(() => deckStatusOf(draft, library), [draft, library]);
    const pulled = useMemo(() => new Set(deckCards(draft).map((card) => card.cardId)), [draft]);
    const highlighted = useMemo(() => new Set(draft.highlighted), [draft.highlighted]);
    const searchContext = useMemo(() => ({ provided: providedAspects(draft, library), highlighted, pulled }), [draft, library, highlighted, pulled]);

    /** The table as the player sees it, for finding open space and laying out rows */
    const getTable = useCallback(() => ({ library, width: Math.max(300, (scrollerRef.current?.clientWidth ?? 800) / view.zoom) }), [library, view.zoom]);

    const imageURLOf = useCallback((cardId: string): string => {
        const card = library.byId.get(cardId);
        return card ? libraryCardImageURL(library, card, { locale, artId: getDraft().arts[cardId] }) : '';
    }, [getDraft, library, locale]);

    const elementOf = (key: string): Element | null => pageRef.current?.querySelector(`[data-card-key="${key}"]`) ?? null;

    /** Cards that move from one place to another are put there at once, and an image flies between the two */
    const launch = (moves: IFlight[]) => {
        flights.current = moves;
        setSettled(new Set(moves.map((move) => move.key)));
    };
    useLayoutEffect(() => {
        const moves = flights.current;
        flights.current = [];
        moves.forEach(({ key, from, imageURL }, index) => {
            const element = elementOf(key);
            if (element) {
                if (index === 0 && element.closest('[data-drop="table"]')) {
                    element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }
                flyCard(from, element, imageURL);
            }
        });
    }, [draft]);
    useEffect(() => {
        if (settled.size > 0) {
            const timer = window.setTimeout(() => setSettled(NoKeys), 60);
            return () => window.clearTimeout(timer);
        }
    }, [settled]);

    /** Shows a card that is on the table already, rather than pulling it twice */
    const pointOut = (cardId: string) => {
        const card = deckCards(getDraft()).find((candidate) => candidate.cardId === cardId);
        const element = card && elementOf(card.key);
        if (element) {
            element.scrollIntoView({ block: 'center', behavior: 'smooth' });
            element.classList.remove('pulse');
            requestAnimationFrame(() => element.classList.add('pulse'));
            window.setTimeout(() => element.classList.remove('pulse'), 1500);
        } else {
            setMessage('That card is already in your deck.');
        }
    };

    const pull = (cardId: string, from?: DOMRect, target?: DropTarget) => {
        const card = library.byId.get(cardId);
        if (!card) {
            return;
        }
        const current = getDraft();
        const result = pullCard(current, cardId, target ?? defaultTargetFor(current, card), getTable());
        if (!result) {
            pointOut(cardId);
            return;
        }
        change(() => result.draft);
        launch(from ? [{ key: result.key, from, imageURL: imageURLOf(cardId) }] : []);
        if (view.mode === PanelMode.Cards) {
            setMessage(`Pulled ${cardName(card)}.`);
        }
    };

    const place = (cards: IDraftCard[], target: DropTarget) => {
        launch(cards.flatMap(({ key, cardId }) => {
            const from = elementOf(key)?.getBoundingClientRect();
            return from ? [{ key, from, imageURL: imageURLOf(cardId) }] : [];
        }));
        change((current) => placeCards(current, cards, target, getTable()));
        setSelected(NoKeys);
    };

    // ---------------- Dragging ----------------//

    const cardsOf = (payload: DragPayload): string[] => (payload.from === 'library' ? [payload.cardId] : payload.cards.map((card) => card.cardId));

    const ghostSizeOf = (payload: DragPayload) => {
        const size = cardSizeOf(library.byId.get(cardsOf(payload)[0]));
        return { width: size.width * view.zoom, height: size.height * view.zoom };
    };

    /** A pile is held by its name, a single card by where it was picked up */
    const grabOffsetOf = (payload: DragPayload, grab: IPoint): IPoint => {
        const size = ghostSizeOf(payload);
        return payload.from === 'draft' && payload.pileId ? { x: grab.x * size.width, y: -12 } : { x: grab.x * size.width, y: grab.y * size.height };
    };

    const resolveTarget = (payload: DragPayload, pointer: IPoint, grab: IPoint): DropTarget | null => {
        const area = document.elementsFromPoint(pointer.x, pointer.y)
            .map((element) => element.closest('[data-drop]')?.getAttribute('data-drop'))
            .find(Boolean) as DropArea | undefined;
        const cardIds = cardsOf(payload);
        const only = cardIds.length === 1 ? library.byId.get(cardIds[0]) : undefined;

        switch (area) {
            case 'leader0':
            case 'leader1':
                return only?.type === 'leader' ? { type: 'leader', index: area === 'leader0' ? 0 : 1 } : null;
            case 'base':
                return only?.type === 'base' ? { type: 'base' } : null;
            case 'drawer':
                return { type: 'drawer' };
            case 'cut':
            case 'cards':
                // a card dropped back on the binder is cut too, so that it isn't lost by a slip of the hand
                return payload.from === 'draft' ? { type: 'cut' } : null;
            case 'tableRail':
                return { type: 'free' };
            case 'table': {
                const scroller = scrollerRef.current;
                if (!scroller) {
                    return null;
                }
                const rect = scroller.getBoundingClientRect();
                const toTable = (x: number, y: number) => ({ x: (x - rect.left + scroller.scrollLeft) / view.zoom, y: (y - rect.top + scroller.scrollTop) / view.zoom });
                const dragged = new Set(payload.from === 'draft' ? payload.cards.map((card) => card.key) : []);
                const pile = findPileAt(getDraft().piles, library, toTable(pointer.x, pointer.y), dragged);
                if (pile) {
                    return { type: 'pile', ...pile };
                }
                const offset = grabOffsetOf(payload, grab);
                return { type: 'spot', ...toTable(pointer.x - offset.x, pointer.y - offset.y) };
            }
            default:
                return null;
        }
    };

    const drop = (payload: DragPayload, target: DropTarget, pointer: IPoint, grab: IPoint) => {
        const offset = grabOffsetOf(payload, grab);
        const size = ghostSizeOf(payload);
        const rectOf = (index: number) => new DOMRect(pointer.x - offset.x, pointer.y - offset.y + Math.min(index, MaxGhostCards) * PileStep * view.zoom, size.width, size.height);

        if (payload.from === 'library') {
            const current = getDraft();
            const existing = deckCards(current).find((card) => card.cardId === payload.cardId);
            if (existing && !hasRoomFor(current, library, payload.cardId)) {
                // it is in the deck already, so this moves it
                launch([{ key: existing.key, from: rectOf(0), imageURL: imageURLOf(payload.cardId) }]);
                change((latest) => placeCards(latest, [existing], target, getTable()));
            } else {
                pull(payload.cardId, rectOf(0), target);
            }
            return;
        }

        launch(payload.cards.map(({ key, cardId }, index) => ({ key, from: rectOf(index), imageURL: imageURLOf(cardId) })));
        const { cards, pileId } = payload;
        change((current) => (pileId && target.type === 'spot'
            ? movePile(current, pileId, target.x, target.y)
            : placeCards(current, cards, target, getTable())));
        setSelected(NoKeys);
    };

    const { drag, press } = useCardDrag<DragPayload, DropTarget>({ resolveTarget, onDrop: drop, ghostRef, scrollerRef });
    const draggedKeys = useMemo(() => (drag?.payload.from === 'draft' ? new Set(drag.payload.cards.map((card) => card.key)) : NoKeys), [drag?.payload]);
    const draggedCards = drag ? cardsOf(drag.payload) : [];
    const draggedType = draggedCards.length === 1 ? library.byId.get(draggedCards[0])?.type : undefined;

    const toggleSelected = (key: string) => setSelected((current) => {
        const next = new Set(current);
        if (!next.delete(key)) {
            next.add(key);
        }
        return next;
    });

    const openMenuFor = (card: IDraftCard, event: { clientX: number; clientY: number }) =>
        setMenu({ cardId: card.cardId, draftCard: card, x: event.clientX, y: event.clientY });

    const pressCard = (event: PointerEvent, card: IDraftCard) => {
        const isAdding = event.ctrlKey || event.metaKey || event.shiftKey;
        // a selected card brings the others along, in the order they lie in
        const cards = selected.has(card.key)
            ? draft.piles.flatMap((pile) => pile.cards).filter((candidate) => selected.has(candidate.key))
            : [card];
        const isOnTable = draft.piles.some((pile) => pile.cards.some((candidate) => candidate.key === card.key));
        press(event, {
            payload: { from: 'draft', cards },
            onTap: (up) => (isOnTable && (isAdding || selected.size > 0) ? toggleSelected(card.key) : openMenuFor(card, up)),
            onHold: (up) => openMenuFor(card, up),
        });
    };

    const pressLibraryCard = (event: PointerEvent, card: ILibraryCard) => {
        const element = event.currentTarget;
        press(event, {
            payload: { from: 'library', cardId: card.id },
            onTap: () => pull(card.id, element.getBoundingClientRect()),
            onHold: (up) => setMenu({ cardId: card.id, x: up.clientX, y: up.clientY }),
        });
    };

    // ---------------- Keyboard ----------------//

    const selectedCards = [...selected].map((key) => findDraftCard(draft, key)).filter((card): card is IDraftCard => !!card);
    const onKeyDown = useRef<(event: KeyboardEvent) => void>(() => {});
    onKeyDown.current = (event) => {
        if (event.target instanceof HTMLElement && event.target.closest('input:not([type=range]), textarea, [role="dialog"], [role="menu"], [role="listbox"]')) {
            return;
        }
        const key = event.key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && (key === 'z' || key === 'y')) {
            event.preventDefault();
            if (key === 'y' || event.shiftKey) {
                redo();
            } else {
                undo();
            }
        } else if (key === 'escape') {
            setSelected(NoKeys);
        } else if (selectedCards.length > 0 && (key === 'delete' || key === 'backspace')) {
            event.preventDefault();
            place(selectedCards, { type: 'cut' });
        } else if (selectedCards.length > 0 && key === 'h' && !event.ctrlKey && !event.metaKey) {
            change((current) => toggleHighlight(current, selectedCards.map((card) => card.cardId)));
        }
    };
    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown.current(event);
        window.addEventListener('keydown', listener);
        return () => window.removeEventListener('keydown', listener);
    }, []);

    // ---------------- Whole decks ----------------//

    const openDraft = (next: IDeckDraft) => {
        open(next);
        setSelected(NoKeys);
        scrollerRef.current?.scrollTo(0, 0);
    };
    const openNewDraft = (next: IDeckDraft) => {
        saveDraft(next, library);
        openDraft(next);
    };

    const importDeck = async (input: string): Promise<string | null> => {
        let decklist: IDecklist | null | undefined;
        try {
            if (input.trim().startsWith('{')) {
                // unlike the lobby's form (`validateDeckJSON`), a deck that isn't finished is fine here
                decklist = JSON.parse(input) as IDecklist;
            } else {
                decklist = await fetchDeckData(input.trim(), false) as IDecklist | undefined;
            }
        } catch (error) {
            return error instanceof SyntaxError ? 'That isn\'t a complete decklist: check that all of it was copied.' : 'That deck couldn\'t be loaded. Check the link and that the deck is public, or paste its JSON instead.';
        }
        if (!decklist || typeof decklist !== 'object' || (!Array.isArray(decklist.deck) && !decklist.leader)) {
            return 'No deck was found in that.';
        }
        const imported = fromDecklist(decklist, library, getTable().width);
        if (deckCards(imported.draft).length === 0) {
            return 'None of the cards in that deck are known here.';
        }
        openNewDraft(imported.draft);
        setMessage(imported.unknown.length > 0 ? `Imported. Left out, as they aren't known here: ${imported.unknown.join(', ')}` : `Imported ${imported.draft.name}.`);
        return null;
    };

    const copyDecklist = async () => {
        try {
            await navigator.clipboard.writeText(JSON.stringify(toDecklist(draft, library)));
            setMessage('Decklist copied. Paste it into a lobby or a deck site.');
        } catch {
            setMessage('This browser didn\'t allow copying.');
        }
    };

    const play = () => {
        // saved again, as a deck that was only opened may be from before decks were listed
        if (saveDraft(draft, library) && chooseDeckToPlay(draft.id)) {
            router.push('/');
        } else {
            void copyDecklist();
        }
    };

    const findCardsFor = (type: 'leader' | 'base') => {
        setFilters({ ...NoFilters, types: [type], sort: filters.sort });
        changeView({ cardsView: CardsView.Search, mode: view.mode === PanelMode.Table ? PanelMode.Split : view.mode });
    };

    const startResize = (event: PointerEvent) => {
        event.preventDefault();
        const page = pageRef.current?.getBoundingClientRect();
        if (!page) {
            return;
        }
        const onMove = (move: globalThis.PointerEvent) => {
            const share = isNarrow ? (move.clientY - page.top) / page.height : (move.clientX - page.left) / page.width;
            changeView({ split: Math.max(SplitRange.min, Math.min(SplitRange.max, share * 100)) });
        };
        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    };

    // ----------------Styles----------------//
    const styles = {
        page: {
            height: '100dvh',
            display: 'flex',
            flexDirection: isNarrow ? 'column' : 'row',
            overflow: 'hidden',
            background: Palette.matEdge,
            color: Palette.ink,
            ...(drag ? { cursor: 'grabbing', '& *': { cursor: 'grabbing !important' } } : {}),
        },
        panel: { position: 'relative', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' },
        divider: {
            flex: 'none',
            position: 'relative',
            background: '#05080c',
            touchAction: 'none',
            ...(isNarrow ? { height: '10px', cursor: 'row-resize' } : { width: '10px', cursor: 'col-resize' }),
            '&::after': {
                content: '""',
                position: 'absolute',
                inset: 0,
                margin: 'auto',
                borderRadius: '2px',
                background: Palette.muted,
                ...(isNarrow ? { width: '44px', height: '4px' } : { width: '4px', height: '44px' }),
            },
            '&:focus-visible': { outline: `2px solid ${Palette.accent}` },
        },
        // a minimized panel: a strip at the side that opens it, and that cards can still be dropped on
        rail: {
            flex: 'none',
            border: 'none',
            background: Palette.bar,
            color: Palette.ink,
            font: 'inherit',
            fontSize: '15px',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            transition: 'background 140ms',
            ...(isNarrow ? { height: '48px', padding: '0 14px' } : { width: '48px', padding: '14px 0', writingMode: 'vertical-rl' }),
            '&.wanted': { boxShadow: `inset 0 0 0 2px ${Palette.accent}` },
            '&.over': { background: Palette.accent, color: '#00131c' },
            '@media (hover: hover)': { '&:hover': { background: '#1d2936' } },
            '&:focus-visible': { outline: `2px solid ${Palette.accent}`, outlineOffset: '-3px' },
        },
        cardsTabs: { flex: 'none', display: 'flex', gap: '6px', padding: '10px 12px 0', background: Palette.bar, '& button': { ...smallButton, fontSize: '15px' }, '& .size': { marginLeft: 'auto' } },
        table: { position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
        selection: {
            position: 'absolute',
            left: '50%',
            bottom: '14px',
            transform: 'translateX(-50%)',
            zIndex: 5,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 8px 7px 14px',
            borderRadius: '12px',
            background: '#0a1017',
            border: `1px solid ${Palette.accent}`,
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.6)',
            fontSize: '14px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            '& button': smallButton,
        },
        ghost: {
            position: 'fixed',
            left: 0,
            top: 0,
            zIndex: 1300,
            pointerEvents: 'none',
            willChange: 'transform',
            ...cardFaceStyles,
            '& .ghostCard': { position: 'absolute', filter: 'drop-shadow(0 14px 16px rgba(0, 0, 0, 0.55))' },
        },
    };

    const grow = (size: number) => ({ flex: `${size} 1 0` });
    const isOver = (type: DropTarget['type']) => drag?.target?.type === type;

    const sizeButton = (mode: PanelMode) => (view.mode === mode ? (
        <button type="button" title="Show both panels" aria-label="Show both panels" onClick={() => changeView({ mode: PanelMode.Split })}><CloseFullscreenIcon /></button>
    ) : (
        <button type="button" title="Use the whole page" aria-label={`Expand the ${mode === PanelMode.Table ? 'table' : 'cards'}`} onClick={() => changeView({ mode })}><OpenInFullIcon /></button>
    ));

    const libraryActions = { onPress: pressLibraryCard, onPull: (card: ILibraryCard, element: Element) => pull(card.id, element.getBoundingClientRect()), onOpenMenu: setMenu, onPreview: setPreview };

    return (
        <Box ref={pageRef} component="main" sx={styles.page} data-testid="deck-builder">
            {view.mode === PanelMode.Cards ? (
                <Box
                    component="button"
                    type="button"
                    sx={styles.rail}
                    className={isOver('free') ? 'over' : drag ? 'wanted' : ''}
                    data-drop="tableRail"
                    aria-label={`Show the table, ${status.count} cards pulled`}
                    onClick={() => changeView({ mode: PanelMode.Split })}
                >
                    <ViewColumnIcon /> Your table: {status.count} pulled
                </Box>
            ) : (
                <Box component="section" aria-label="Your deck" sx={styles.panel} style={grow(view.mode === PanelMode.Split ? view.split : 100)}>
                    <DeckToolbar
                        library={library}
                        draft={draft}
                        canUndo={canUndo}
                        canRedo={canRedo}
                        canPlay={status.problems.length === 0}
                        zoom={view.zoom}
                        onZoom={(zoom) => changeView({ zoom })}
                        onUndo={undo}
                        onRedo={redo}
                        onTidy={(by: TidyBy) => {
                            change((current) => tidyTable(current, by, getTable()));
                            scrollerRef.current?.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
                        }}
                        onRename={(name) => change((current) => ({ ...current, name }))}
                        onNew={() => openDraft(createDraft(NewDeckName))}
                        onDuplicate={() => {
                            openNewDraft({ ...getDraft(), id: randomUUID(), name: `${draft.name} (copy)`, updatedAt: Date.now() });
                            setMessage('This is the copy. The original is under its own name.');
                        }}
                        onDelete={() => {
                            deleteDeck(draft.id);
                            void syncDecksAsync().catch(() => setMessage('Deleted here. It goes from your profile once the server can be reached.'));
                            openDraft(loadDrafts(library)[0] ?? createDraft(NewDeckName));
                        }}
                        onOpen={openNewDraft}
                        getDrafts={() => loadDrafts(library)}
                        onImport={importDeck}
                        onCopy={() => void copyDecklist()}
                        onPlay={play}
                        saveState={saveState}
                        onOpenProfile={() => setIsProfileOpen(true)}
                        sizeButton={sizeButton(PanelMode.Table)}
                    />
                    <DeckSlots
                        draft={draft}
                        status={status}
                        draggedKeys={draggedKeys}
                        draggedType={draggedType}
                        dropTarget={drag?.target ?? null}
                        onPressCard={pressCard}
                        onOpenMenu={setMenu}
                        onPreview={setPreview}
                        isCompact={isNarrow}
                        onFind={findCardsFor}
                    />
                    <Box sx={styles.table}>
                        <CardTable
                            draft={draft}
                            zoom={view.zoom}
                            scrollerRef={scrollerRef}
                            selected={selected}
                            draggedKeys={draggedKeys}
                            settledKeys={settled}
                            dropTarget={drag?.target ?? null}
                            onPressCard={pressCard}
                            onPressPile={(event, pile, onTap) => press(event, { payload: { from: 'draft', cards: pile.cards, pileId: pile.id }, onTap, onHold: onTap })}
                            onSelect={(keys) => setSelected(keys.length > 0 ? new Set(keys) : NoKeys)}
                            onRenamePile={(pileId, name) => change((current) => (current.piles.find((pile) => pile.id === pileId)?.name === name.trim() ? current : renamePile(current, pileId, name)))}
                            onOpenMenu={setMenu}
                            onPreview={setPreview}
                        />
                        {selectedCards.length > 0 && !drag && (
                            <Box sx={styles.selection}>
                                {selectedCards.length} selected
                                <button type="button" onClick={() => place(selectedCards, { type: 'cut' })}>Cut</button>
                                <button type="button" onClick={() => place(selectedCards, { type: 'drawer' })}>Drawer</button>
                                <button type="button" onClick={() => change((current) => toggleHighlight(current, selectedCards.map((card) => card.cardId)))}>Highlight</button>
                                <button
                                    type="button"
                                    disabled={selectedCards.length < 2}
                                    onClick={() => {
                                        const first = draft.piles.find((pile) => pile.cards.some((card) => selected.has(card.key)));
                                        place(draft.piles.flatMap((pile) => pile.cards).filter((card) => selected.has(card.key)), { type: 'spot', x: first?.x ?? 0, y: first?.y ?? 0 });
                                    }}
                                >
                                    Pile up
                                </button>
                                <button type="button" onClick={() => setSelected(NoKeys)}>Done</button>
                            </Box>
                        )}
                    </Box>
                    {/* on a phone, empty trays only take up room until there is something to put in them */}
                    {(!isNarrow || drag || draft.cut.length > 0 || draft.drawer.length > 0) && (
                        <SideTrays
                            draft={draft}
                            draggedKeys={draggedKeys}
                            open={[...(view.cutOpen ? [SideTray.Cut] : []), ...(view.drawerOpen ? [SideTray.Drawer] : [])]}
                            onOpenChange={(open) => changeView({ cutOpen: open.includes(SideTray.Cut), drawerOpen: open.includes(SideTray.Drawer) })}
                            target={isOver('cut') ? SideTray.Cut : isOver('drawer') ? SideTray.Drawer : null}
                            wanted={!drag ? [] : drag.payload.from === 'draft' ? [SideTray.Cut, SideTray.Drawer] : [SideTray.Drawer]}
                            isCompact={isNarrow}
                            onPressCard={pressCard}
                            onOpenMenu={setMenu}
                            onPreview={setPreview}
                            onEmptyCut={() => change((current) => ({ ...current, cut: [] }))}
                        />
                    )}
                </Box>
            )}

            {view.mode === PanelMode.Split && (
                <Box
                    sx={styles.divider}
                    role="separator"
                    aria-label="Resize the panels"
                    aria-orientation={isNarrow ? 'horizontal' : 'vertical'}
                    aria-valuenow={Math.round(view.split)}
                    aria-valuemin={SplitRange.min}
                    aria-valuemax={SplitRange.max}
                    tabIndex={0}
                    onPointerDown={startResize}
                    onDoubleClick={() => changeView({ split: DefaultView.split })}
                    onKeyDown={(event) => {
                        const step = { ArrowLeft: -4, ArrowUp: -4, ArrowRight: 4, ArrowDown: 4 }[event.key];
                        if (step) {
                            event.preventDefault();
                            changeView({ split: Math.max(SplitRange.min, Math.min(SplitRange.max, view.split + step)) });
                        }
                    }}
                />
            )}

            {view.mode === PanelMode.Table ? (
                <Box
                    component="button"
                    type="button"
                    sx={styles.rail}
                    className={isOver('cut') ? 'over' : ''}
                    data-drop="cards"
                    onClick={() => changeView({ mode: PanelMode.Split })}
                >
                    <ViewColumnIcon /> Find cards
                </Box>
            ) : (
                <Box component="section" aria-label="All cards" sx={styles.panel} style={grow(view.mode === PanelMode.Split ? 100 - view.split : 100)} data-drop="cards">
                    <Box sx={styles.cardsTabs} role="tablist" aria-label="Ways to find cards">
                        <button type="button" role="tab" aria-selected={view.cardsView === CardsView.Search} onClick={() => changeView({ cardsView: CardsView.Search })}>Search</button>
                        <button type="button" role="tab" aria-selected={view.cardsView === CardsView.Binder} onClick={() => changeView({ cardsView: CardsView.Binder })}>Binder</button>
                        <Box className="size" sx={{ display: 'flex' }}>{sizeButton(PanelMode.Cards)}</Box>
                    </Box>
                    {view.cardsView === CardsView.Search ? (
                        <CardSearch
                            {...libraryActions}
                            filters={filters}
                            onFiltersChange={setFilters}
                            context={searchContext}
                            arts={draft.arts}
                            layout={view.resultLayout}
                            onLayoutChange={(resultLayout) => changeView({ resultLayout })}
                        />
                    ) : (
                        <CardBinder
                            {...libraryActions}
                            setCode={view.binderSet}
                            onSetChange={(binderSet) => changeView({ binderSet })}
                            pulled={pulled}
                            highlighted={highlighted}
                            arts={draft.arts}
                        />
                    )}
                </Box>
            )}

            {drag && (
                <Box ref={ghostRef} sx={styles.ghost} aria-hidden>
                    <DragGhost drag={drag} library={library} arts={draft.arts} size={ghostSizeOf(drag.payload)} offset={grabOffsetOf(drag.payload, drag.grab)} step={PileStep * view.zoom} />
                </Box>
            )}
            {!drag && !menu && <CardPreview preview={preview} arts={draft.arts} />}

            <CardMenu
                menu={menu}
                draft={draft}
                onClose={() => setMenu(null)}
                onPull={(cardId) => pull(cardId)}
                onPlace={(card, target) => place([card], target)}
                onRemove={(card) => change((current) => removeCards(current, [card.key]))}
                onSelect={(card) => setSelected(new Set([card.key]))}
                onToggleHighlight={(cardId) => change((current) => toggleHighlight(current, [cardId]))}
                onChooseArt={(cardId, artId) => change((current) => chooseArt(current, cardId, artId))}
            />
            <ProfileDialog
                isOpen={isProfileOpen}
                onClose={() => setIsProfileOpen(false)}
                nickname={getStoredNickname() ?? ''}
                onMessage={setMessage}
                onClosed={() => openDraft(loadCurrentDraft(library, NewDeckName))}
            />
            <Snackbar open={message !== null} autoHideDuration={4500} onClose={(_, reason) => reason !== 'clickaway' && setMessage(null)} message={message} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ pointerEvents: 'none' }} ContentProps={{ sx: messageStyles }} />
        </Box>
    );
};

interface IDragGhostProps {
    drag: IActiveDrag<DragPayload, DropTarget>;
    library: ICardLibrary;
    arts: Record<string, string>;
    size: { width: number; height: number };
    offset: IPoint;
    step: number;
}

/** What is under the pointer during a drag: the card or the fanned pile, held where it was picked up */
const DragGhost: React.FC<IDragGhostProps> = ({ drag, library, arts, size, offset, step }) => {
    const cardIds = drag.payload.from === 'library' ? [drag.payload.cardId] : drag.payload.cards.map((card) => card.cardId);
    return (
        <>
            {cardIds.slice(0, MaxGhostCards).map((cardId, index) => {
                const card = library.byId.get(cardId);
                return card && (
                    <div
                        key={index}
                        className="ghostCard"
                        style={{ left: -offset.x, top: -offset.y + index * step, width: size.width, height: isLandscape(card) ? size.width * 0.72 : size.width * 1.39 }}
                    >
                        <CardFace card={card} artId={arts[cardId]} />
                    </div>
                );
            })}
        </>
    );
};

export default DeckBuilder;
