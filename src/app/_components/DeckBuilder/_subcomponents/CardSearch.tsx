import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, MenuItem, Select } from '@mui/material';
import GridViewIcon from '@mui/icons-material/GridView';
import ViewListIcon from '@mui/icons-material/ViewList';
import TuneIcon from '@mui/icons-material/Tune';
import CheckIcon from '@mui/icons-material/Check';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { cardName, type ILibraryCard, isLandscape, printingCode } from '@/app/_utils/deckBuilder/cardLibrary';
import { parseCardQuery } from '@/app/_utils/deckBuilder/cardQuery';
import { CardSort, type ICardFilters, type ISearchContext, NoFilters, searchCards } from '@/app/_utils/deckBuilder/cardSearch';
import { AlignmentAspects, capitalize, ColourAspects } from '@/app/_utils/deckBuilder/deckDraft';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, draggableStyles, Palette, smallButton } from '../deckBuilderStyles';
import { type ILibraryCardActions, ResultLayout } from '../DeckBuilderTypes';
import AspectIcons, { AspectIcon } from './AspectIcons';
import CardFace from './CardFace';
import SearchHelp from './SearchHelp';

interface ICardSearchProps extends ILibraryCardActions {
    filters: ICardFilters;
    onFiltersChange: (filters: ICardFilters) => void;
    context: ISearchContext;
    arts: Record<string, string>;
    layout: ResultLayout;
    onLayoutChange: (layout: ResultLayout) => void;
}

/** How many cards are drawn at first, and added each time the end comes in sight */
const CardsPerStep = 60;

/** How long after the last letter a notice shows: most are about a word that isn't finished */
const NoticeDelayMs = 700;

const typeNames = { unit: 'Units', event: 'Events', upgrade: 'Upgrades', leader: 'Leaders', base: 'Bases' };
const sortNames = { [CardSort.Cost]: 'Cost', [CardSort.Name]: 'Name', [CardSort.Number]: 'Set and number', [CardSort.Power]: 'Power' };

const statsOf = (card: ILibraryCard): string => {
    if (card.power === undefined || card.type === 'base') {
        return capitalize(card.type);
    }
    return card.type === 'upgrade' ? `+${card.power}/+${card.hp ?? 0}` : `${card.power}/${card.hp ?? 0}`;
};

const toggled = <TValue,>(values: TValue[], value: TValue): TValue[] =>
    (values.includes(value) ? values.filter((other) => other !== value) : [...values, value]);

/** Every card, to search and filter, as images or as a list */
const CardSearch: React.FC<ICardSearchProps> = ({ filters, onFiltersChange, context, arts, layout, onLayoutChange, onPress, onPull, onOpenMenu, onPreview }) => {
    const library = useCardLibrary();
    const scrollerRef = useRef<HTMLDivElement>(null);
    const endRef = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(CardsPerStep);
    const [showMore, setShowMore] = useState(false);

    const [showHelp, setShowHelp] = useState(false);
    const [notices, setNotices] = useState<string[]>([]);

    const query = useMemo(() => parseCardQuery(filters.text, library), [library, filters.text]);
    const cards = useMemo(() => searchCards(library, query, filters, context), [library, query, filters, context]);
    const keywords = useMemo(() => [...new Set(library.cards.flatMap((card) => card.keywords))].sort(), [library]);
    const traits = useMemo(() => [...new Set(library.cards.flatMap((card) => card.traits))].sort(), [library]);

    // a new search starts from the top; pulling a card with "Not pulled" on must not
    useEffect(() => {
        setShown(CardsPerStep);
        scrollerRef.current?.scrollTo(0, 0);
    }, [filters]);

    useEffect(() => {
        if (query.notices.length === 0) {
            setNotices([]);
            return;
        }
        const timer = setTimeout(() => setNotices(query.notices), NoticeDelayMs);
        return () => clearTimeout(timer);
    }, [query]);

    useEffect(() => {
        if (!endRef.current || typeof IntersectionObserver === 'undefined') {
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => entries.some((entry) => entry.isIntersecting) && setShown((count) => count + CardsPerStep),
            { root: scrollerRef.current, rootMargin: '900px' }
        );
        observer.observe(endRef.current);
        return () => observer.disconnect();
    }, [shown, cards.length]);

    const set = (change: Partial<ICardFilters>) => onFiltersChange({ ...filters, ...change });
    const hiddenFilters = [filters.set, filters.keyword, filters.trait].filter(Boolean).length + filters.costs.length;
    const hasFilters = JSON.stringify({ ...filters, sort: NoFilters.sort }) !== JSON.stringify(NoFilters);

    // ----------------Styles----------------//
    const styles = {
        filters: {
            flex: 'none',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
            padding: '10px 12px',
            background: Palette.bar,
            borderBottom: `1px solid ${Palette.line}`,
            '& > input': {
                flex: '1 1 180px',
                minWidth: 0,
                height: '40px',
                padding: '0 12px',
                borderRadius: '8px',
                border: `1px solid ${Palette.line}`,
                background: 'rgba(0, 0, 0, 0.35)',
                color: Palette.ink,
                font: 'inherit',
                fontSize: '16px',
                '&::placeholder': { color: Palette.muted },
                '&:focus-visible': { outline: `2px solid ${Palette.accent}` },
            },
            '& button': smallButton,
            '& .icons': { display: 'flex', gap: '3px', '& button': { padding: '0 7px' } },
            '& .MuiInputBase-root': { height: '36px', margin: 0, fontSize: '14px', fontWeight: 600, borderRadius: '8px', background: 'rgba(255, 255, 255, 0.07)', color: Palette.ink },
            '& .MuiSelect-select': { padding: '7px 32px 7px 10px', background: 'none' },
            '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
            '& .MuiSvgIcon-root': { color: 'inherit' },
        },
        notices: { flexBasis: '100%', color: Palette.warning, fontSize: '14px', lineHeight: 1.35, overflowWrap: 'anywhere', '& p': { margin: 0 } },
        count: { color: Palette.muted, fontSize: '14px', marginLeft: 'auto', whiteSpace: 'nowrap' },
        results: {
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
            padding: '12px',
            ...cardFaceStyles,
            '& .grid': { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))', gap: '10px', alignItems: 'center' },
            '& .grid button': {
                position: 'relative',
                width: '100%',
                padding: 0,
                border: 'none',
                background: 'none',
                aspectRatio: '287 / 400',
                transition: 'transform 140ms',
                ...draggableStyles,
                '&.landscape': { aspectRatio: '400 / 287' },
                '@media (hover: hover)': { '&:hover': { transform: 'translateY(-4px) scale(1.03)', zIndex: 1 } },
                '&.pulled img': { filter: 'brightness(0.42) saturate(0.5)' },
            },
            '& .tick': {
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                color: Palette.accent,
                '& svg': { fontSize: '44px', filter: 'drop-shadow(0 1px 3px black)' },
            },
            '& .list button': {
                display: 'grid',
                gridTemplateColumns: '30px minmax(0, 1fr) auto 78px 22px',
                alignItems: 'center',
                gap: '10px',
                width: '100%',
                minHeight: '46px',
                padding: '5px 8px',
                border: 'none',
                borderBottom: `1px solid ${Palette.line}`,
                background: 'none',
                color: Palette.ink,
                font: 'inherit',
                fontSize: '15px',
                textAlign: 'left',
                ...draggableStyles,
                '@media (hover: hover)': { '&:hover': { background: 'rgba(255, 255, 255, 0.06)' } },
                '&.pulled .name': { color: Palette.muted },
                '&.highlighted .name b': { color: Palette.highlight },
                '& .cost': { display: 'grid', placeItems: 'center', height: '28px', borderRadius: '6px', background: '#d9a51c', color: '#1c1400', fontWeight: 800, '&.none': { background: 'none' } },
                '& .name': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', '& b': { fontWeight: 600 }, '& span': { color: Palette.muted } },
                '& .aspects': { display: 'flex', gap: '2px' },
                '& .detail': { color: Palette.muted, fontSize: '13px', textAlign: 'right', whiteSpace: 'nowrap' },
                '& svg': { color: Palette.accent, fontSize: '20px' },
            },
        },
        none: { padding: '48px 16px', textAlign: 'center', color: Palette.muted, fontSize: '16px', '& button': { ...smallButton, marginTop: '12px' } },
    };

    const picker = (label: string, value: string, options: { value: string; label: string }[], onChange: (value: string) => void) => (
        <Select
            size="small"
            displayEmpty
            value={value}
            onChange={(event) => onChange(event.target.value)}
            inputProps={{ 'aria-label': label }}
            MenuProps={{ slotProps: { paper: { sx: { maxHeight: 420 } } } }}
        >
            <MenuItem value="">{label}</MenuItem>
            {options.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
        </Select>
    );

    return (
        <>
            <Box sx={styles.filters}>
                <input
                    type="search"
                    aria-label="Search cards"
                    placeholder="Search, or try c:red cost<=3"
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={filters.text}
                    onChange={(event) => set({ text: event.target.value })}
                />
                <span className="icons">
                    <button type="button" aria-label="How to search" title="How to search" onClick={() => setShowHelp(true)}><HelpOutlineIcon /></button>
                </span>
                <button type="button" aria-pressed={showMore} onClick={() => setShowMore(!showMore)}>
                    <TuneIcon /> Filters{hiddenFilters > 0 && ` (${hiddenFilters})`}
                </button>
                <span className="icons">
                    <button type="button" aria-label="Show as images" aria-pressed={layout === ResultLayout.Grid} onClick={() => onLayoutChange(ResultLayout.Grid)}><GridViewIcon /></button>
                    <button type="button" aria-label="Show as a list" aria-pressed={layout === ResultLayout.List} onClick={() => onLayoutChange(ResultLayout.List)}><ViewListIcon /></button>
                </span>
                {notices.length > 0 && <Box sx={styles.notices} role="status">{notices.map((notice) => <p key={notice}>{notice}</p>)}</Box>}
                <span className="icons" style={{ flexBasis: '100%', height: 0 }} />
                <span className="icons">
                    {[...ColourAspects, ...AlignmentAspects].map((aspect) => (
                        <button key={aspect} type="button" aria-label={capitalize(aspect)} aria-pressed={filters.aspects.includes(aspect)} onClick={() => set({ aspects: toggled(filters.aspects, aspect) })}>
                            <AspectIcon aspect={aspect} size={22} />
                        </button>
                    ))}
                    <button type="button" title="Cards with no aspect" aria-pressed={filters.aspects.includes('none')} onClick={() => set({ aspects: toggled(filters.aspects, 'none') })}>None</button>
                </span>
                <button
                    type="button"
                    title="Only cards your leaders and base play at no extra cost"
                    aria-pressed={filters.inAspect}
                    disabled={context.provided.length === 0 && !filters.inAspect}
                    onClick={() => set({ inAspect: !filters.inAspect })}
                >
                    Fits my leaders
                </button>
                {showMore && (
                    <>
                        <span className="icons" style={{ flexBasis: '100%', height: 0 }} />
                        <span className="icons">
                            {Object.entries(typeNames).map(([type, name]) => (
                                <button key={type} type="button" aria-pressed={filters.types.includes(type)} onClick={() => set({ types: toggled(filters.types, type) })}>{name}</button>
                            ))}
                        </span>
                        <span className="icons" role="group" aria-label="Cost">
                            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cost) => (
                                <button key={cost} type="button" aria-label={`Cost ${cost}${cost === 8 ? ' or more' : ''}`} aria-pressed={filters.costs.includes(cost)} onClick={() => set({ costs: toggled(filters.costs, cost) })}>
                                    {cost}{cost === 8 && '+'}
                                </button>
                            ))}
                        </span>
                        {picker('Any set', filters.set, library.sets.map(({ code, name }) => ({ value: code, label: name })), (value) => set({ set: value }))}
                        {picker('Any keyword', filters.keyword, keywords.map((keyword) => ({ value: keyword, label: capitalize(keyword) })), (value) => set({ keyword: value }))}
                        {picker('Any trait', filters.trait, traits.map((trait) => ({ value: trait, label: capitalize(trait) })), (value) => set({ trait: value }))}
                        <button type="button" aria-pressed={filters.highlighted} onClick={() => set({ highlighted: !filters.highlighted })}>Highlighted</button>
                        <button type="button" aria-pressed={filters.hidePulled} onClick={() => set({ hidePulled: !filters.hidePulled })}>Not pulled</button>
                        <Select size="small" value={filters.sort} onChange={(event) => set({ sort: event.target.value as CardSort })} inputProps={{ 'aria-label': 'Sort by' }}>
                            {Object.entries(sortNames).map(([sort, name]) => <MenuItem key={sort} value={sort}>Sort: {name}</MenuItem>)}
                        </Select>
                    </>
                )}
                {hasFilters && <button type="button" onClick={() => onFiltersChange({ ...NoFilters, sort: filters.sort })}>Clear</button>}
                <Box component="span" sx={styles.count} aria-live="polite">{cards.length.toLocaleString()} {cards.length === 1 ? 'card' : 'cards'}</Box>
            </Box>

            <SearchHelp
                isOpen={showHelp}
                onClose={() => setShowHelp(false)}
                onTry={(text) => {
                    set({ text });
                    setShowHelp(false);
                }}
            />

            <Box ref={scrollerRef} sx={styles.results} data-testid="card-results">
                <div className={layout}>
                    {cards.slice(0, shown).map((card) => {
                        const isPulled = context.pulled.has(card.id);
                        const isHighlighted = context.highlighted.has(card.id);
                        const classes = [isLandscape(card) && 'landscape', isPulled && 'pulled', isHighlighted && 'highlighted'].filter(Boolean).join(' ');
                        const handlers = {
                            className: classes,
                            'data-library-card': card.id,
                            'aria-label': `${cardName(card)}${isPulled ? ', in your deck' : ''}`,
                            onPointerDown: (event: React.PointerEvent) => {
                                onPreview(null);
                                onPress(event, card);
                            },
                            onContextMenu: (event: React.MouseEvent) => {
                                event.preventDefault();
                                if ((event.nativeEvent as PointerEvent).pointerType !== 'touch') {
                                    onOpenMenu({ cardId: card.id, x: event.clientX, y: event.clientY });
                                }
                            },
                            onKeyDown: (event: React.KeyboardEvent) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    onPull(card, event.currentTarget);
                                }
                            },
                        };
                        return layout === ResultLayout.Grid ? (
                            <button key={card.id} type="button" {...handlers}>
                                <CardFace card={card} artId={arts[card.id]} highlighted={isHighlighted}>
                                    {isPulled && <span className="tick"><CheckIcon /></span>}
                                </CardFace>
                            </button>
                        ) : (
                            <button
                                key={card.id}
                                type="button"
                                {...handlers}
                                onPointerEnter={(event) => event.pointerType === 'mouse' && event.buttons === 0 && 
                                    onPreview({ cardId: card.id, rect: event.currentTarget.getBoundingClientRect() })}
                                onPointerLeave={() => onPreview(null)}
                            >
                                <span className={`cost${card.cost === undefined ? ' none' : ''}`}>{card.cost}</span>
                                <span className="name"><b>{card.title}</b>{card.subtitle && <span> {card.subtitle}</span>}</span>
                                <span className="aspects"><AspectIcons aspects={card.aspects} /></span>
                                <span className="detail">
                                    {statsOf(card)}<br />
                                    {printingCode(card.setId).replace('_', ' ')}
                                </span>
                                {isPulled ? <CheckIcon /> : <span />}
                            </button>
                        );
                    })}
                </div>
                {cards.length === 0 && (
                    <Box sx={styles.none}>
                        No cards match.<br />
                        <button type="button" onClick={() => onFiltersChange({ ...NoFilters, sort: filters.sort })}>Clear the filters</button>
                    </Box>
                )}
                {shown < cards.length && <div ref={endRef} style={{ height: 1 }} />}
            </Box>
        </>
    );
};

export default CardSearch;
