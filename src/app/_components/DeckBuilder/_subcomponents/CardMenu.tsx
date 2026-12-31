import React, { useState } from 'react';
import { Box, Popover } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import AddIcon from '@mui/icons-material/Add';
import UndoIcon from '@mui/icons-material/Undo';
import FlipIcon from '@mui/icons-material/Flip';
import MilitaryTechIcon from '@mui/icons-material/MilitaryTech';
import HomeWorkIcon from '@mui/icons-material/HomeWork';
import TableRestaurantIcon from '@mui/icons-material/TableRestaurant';
import LibraryAddCheckIcon from '@mui/icons-material/LibraryAddCheck';
import { cardName, isLandscape, printingCode } from '@/app/_utils/deckBuilder/cardLibrary';
import type { DropTarget, IDeckDraft, IDraftCard } from '@/app/_utils/deckBuilder/deckDraft';
import { hasRoomFor } from '@/app/_utils/deckBuilder/deckDraft';
import { useCardLibrary } from '../CardLibraryContext';
import { cardFaceStyles, Palette, smallButton } from '../deckBuilderStyles';
import type { IOpenMenu } from '../DeckBuilderTypes';
import CardFace from './CardFace';

interface ICardMenuProps {
    menu: IOpenMenu | null;
    draft: IDeckDraft;
    onClose: () => void;
    onPull: (cardId: string) => void;
    onPlace: (card: IDraftCard, target: DropTarget) => void;
    onRemove: (card: IDraftCard) => void;
    onSelect: (card: IDraftCard) => void;
    onToggleHighlight: (cardId: string) => void;
    onChooseArt: (cardId: string, artId: string | undefined) => void;
}

/** What a right click or a long touch on a card opens: the card up close, what can be done with it, and its other arts */
const CardMenu: React.FC<ICardMenuProps> = ({ menu, ...props }) => (
    <Popover
        open={menu !== null}
        onClose={props.onClose}
        onContextMenu={(event) => event.preventDefault()}
        anchorReference="anchorPosition"
        anchorPosition={menu ? { left: menu.x, top: menu.y } : undefined}
        slotProps={{ paper: { sx: { width: 'min(540px, calc(100vw - 24px))', borderRadius: '14px', background: Palette.bar, backgroundImage: 'none', color: Palette.ink, border: `1px solid ${Palette.line}` } } }}
    >
        {menu && <CardMenuContent key={menu.cardId} menu={menu} {...props} />}
    </Popover>
);

const CardMenuContent: React.FC<ICardMenuProps & { menu: IOpenMenu }> = ({
    menu, draft, onClose, onPull, onPlace, onRemove, onSelect, onToggleHighlight, onChooseArt,
}) => {
    const library = useCardLibrary();
    const [unitSide, setUnitSide] = useState(false);
    const card = library.byId.get(menu.cardId);
    if (!card) {
        return null;
    }

    const copy = menu.draftCard;
    const isCut = !!copy && draft.cut.some((candidate) => candidate.key === copy.key);
    const isInDrawer = !!copy && draft.drawer.some((candidate) => candidate.key === copy.key);
    const isInPlace = !!copy && [...draft.leaders, draft.base].some((candidate) => candidate?.key === copy.key);
    const isHighlighted = draft.highlighted.includes(card.id);
    const artId = draft.arts[card.id];

    const act = (action: () => void) => () => {
        onClose();
        action();
    };

    // ----------------Styles----------------//
    const styles = {
        content: { padding: '14px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '12px', ...cardFaceStyles },
        top: { display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)', gap: '14px', alignItems: 'start' },
        art: { aspectRatio: isLandscape(card) && !unitSide ? '400 / 287' : '287 / 400' },
        side: {
            display: 'grid',
            gap: '6px',
            '& h2': { margin: 0, fontSize: '19px', lineHeight: 1.15, fontWeight: 600 },
            '& p': { margin: '0 0 4px', color: Palette.muted, fontSize: '14px' },
            '& button': { ...smallButton, height: '42px', width: '100%', justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'left', lineHeight: 1.1 },
        },
        arts: {
            '& h3': { margin: '0 0 6px', fontSize: '15px', fontWeight: 600 },
            '& p': { margin: 0, color: Palette.muted, fontSize: '14px' },
            '& div': {
                display: 'grid',
                gridTemplateColumns: `repeat(auto-fill, minmax(${isLandscape(card) ? 134 : 92}px, 1fr))`,
                alignItems: 'start',
                gap: '10px',
                padding: '4px',
            },
            '& button': {
                minWidth: 0,
                padding: 0,
                border: 'none',
                background: 'none',
                color: Palette.muted,
                font: 'inherit',
                fontSize: '13px',
                cursor: 'pointer',
                '& .thumb': { display: 'block', aspectRatio: isLandscape(card) ? '400 / 287' : '287 / 400', marginBottom: '4px', borderRadius: '6px' },
                '&[aria-pressed="true"]': { color: Palette.ink, fontWeight: 600, '& .thumb': { boxShadow: `0 0 0 3px ${Palette.accent}` } },
                '&:focus-visible .thumb': { outline: `3px solid ${Palette.accent}`, outlineOffset: '3px' },
            },
        },
    };

    return (
        <Box sx={styles.content} role="menu" aria-label={cardName(card)}>
            <Box sx={styles.top}>
                <Box sx={styles.art}><CardFace card={card} artId={artId} unitSide={unitSide} highlighted={isHighlighted} /></Box>
                <Box sx={styles.side}>
                    <h2>{card.title}</h2>
                    <p>{card.subtitle && <>{card.subtitle}<br /></>}{card.setCodes.map((printing) => printingCode(printing).replace('_', ' ')).join(', ')}</p>
                    {!copy && hasRoomFor(draft, library, card.id) && (
                        <button type="button" onClick={act(() => onPull(card.id))}><AddIcon /> Pull this card</button>
                    )}
                    {copy && (isCut || isInDrawer || isInPlace) && (
                        <button type="button" onClick={act(() => onPlace(copy, { type: 'free' }))}><TableRestaurantIcon /> {isCut ? 'Bring back' : isInDrawer ? 'Put in the deck' : 'Move to the table'}</button>
                    )}
                    {copy && !isInPlace && card.type === 'leader' && [0, 1].map((index) => (
                        <button key={index} type="button" onClick={act(() => onPlace(copy, { type: 'leader', index: index as 0 | 1 }))}>
                            <MilitaryTechIcon /> Use as leader {index + 1}
                        </button>
                    ))}
                    {copy && !isInPlace && card.type === 'base' && (
                        <button type="button" onClick={act(() => onPlace(copy, { type: 'base' }))}><HomeWorkIcon /> Use as base</button>
                    )}
                    <button type="button" onClick={act(() => onToggleHighlight(card.id))}>
                        {isHighlighted ? <StarIcon sx={{ color: Palette.highlight }} /> : <StarBorderIcon />} {isHighlighted ? 'Remove highlight' : 'Highlight'}
                    </button>
                    {copy && !isInDrawer && <button type="button" onClick={act(() => onPlace(copy, { type: 'drawer' }))}><Inventory2Icon /> Move to the drawer</button>}
                    {copy && !isCut && <button type="button" onClick={act(() => onPlace(copy, { type: 'cut' }))}><ContentCutIcon /> Cut</button>}
                    {copy && !isCut && !isInDrawer && !isInPlace && <button type="button" onClick={act(() => onSelect(copy))}><LibraryAddCheckIcon /> Select several</button>}
                    {copy && <button type="button" onClick={act(() => onRemove(copy))}><UndoIcon /> Back to the binder</button>}
                    {card.type === 'leader' && <button type="button" onClick={() => setUnitSide(!unitSide)}><FlipIcon /> See the other side</button>}
                </Box>
            </Box>
            <Box sx={styles.arts}>
                <h3>Card art</h3>
                {card.arts.length === 0 ? <p>This server has only the standard art of this card.</p> : (
                    <div>
                        {[undefined, ...card.arts].map((art) => (
                            <button
                                key={art?.id ?? 'standard'}
                                type="button"
                                aria-pressed={art?.id === card.arts.find((candidate) => candidate.id === artId)?.id}
                                onClick={() => onChooseArt(card.id, art?.id)}
                            >
                                <span className="thumb"><CardFace card={card} artId={art?.id} /></span>
                                {art?.variantType ?? 'Standard'}
                            </button>
                        ))}
                    </div>
                )}
            </Box>
        </Box>
    );
};

export default CardMenu;
