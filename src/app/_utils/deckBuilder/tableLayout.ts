import { type ICardLibrary, type ILibraryCard, isLandscape } from './cardLibrary';
import type { IPile } from './deckDraft';

/**
 * Where things are on the table, in table units: a card's size at 100% zoom. Kept apart from the draft's changes and from
 * the components, which multiply by the zoom.
 */
export const CardSize = { width: 112, height: 156 };
export const LandscapeCardSize = { width: 146, height: 105 };

/** How much of each card shows above the next in a pile: its cost, name and aspects */
export const PileStep = 25;

/** Room above a pile for its name */
export const PileHeader = 26;
export const TableMargin = 14;
const Gap = 12;

export interface IRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export const cardSizeOf = (card: ILibraryCard | undefined) => (card && isLandscape(card) ? LandscapeCardSize : CardSize);

/** Whether a pile shows its name and card count: a card lying by itself doesn't */
export const hasHeader = (pile: IPile): boolean => pile.cards.length > 1 || pile.name !== '';

/** The pile's cards, without its header */
export const pileRect = (pile: IPile, library: ICardLibrary): IRect => {
    const sizes = pile.cards.map((card) => cardSizeOf(library.byId.get(card.cardId)));
    return {
        x: pile.x,
        y: pile.y,
        width: Math.max(...sizes.map((size) => size.width)),
        height: Math.max(...sizes.map((size, index) => index * PileStep + size.height)),
    };
};

const overlaps = (a: IRect, b: IRect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The first open space for a card, looking along each row from the top left, as you would lay out cards by hand */
export const findFreeSpot = (taken: IRect[], size: { width: number; height: number }, tableWidth: number): { x: number; y: number } => {
    const stepX = CardSize.width + Gap;
    const stepY = CardSize.height + Gap;
    for (let y = PileHeader; ; y += stepY) {
        for (let x = TableMargin; x === TableMargin || x + size.width + TableMargin <= tableWidth; x += stepX) {
            const spot = { x, y, ...size };
            if (!taken.some((rect) => overlaps(rect, spot))) {
                return { x, y };
            }
        }
    }
};

/** Lays piles out in rows, in the order given */
export const layOutPiles = (piles: IPile[], library: ICardLibrary, tableWidth: number): IPile[] => {
    let x = TableMargin;
    let y = PileHeader;
    let rowHeight = 0;
    return piles.map((pile) => {
        const { width, height } = pileRect(pile, library);
        if (x > TableMargin && x + width + TableMargin > tableWidth) {
            x = TableMargin;
            y += rowHeight + PileHeader + Gap;
            rowHeight = 0;
        }
        const placed = { ...pile, x, y };
        x += width + Gap;
        rowHeight = Math.max(rowHeight, height);
        return placed;
    });
};

/** The top pile under a point, and where in it a card dropped there would go; the dragged cards themselves don't count */
export const findPileAt = (
    piles: IPile[],
    library: ICardLibrary,
    point: { x: number; y: number },
    draggedKeys: ReadonlySet<string>
): { pileId: string; index: number } | null => {
    for (const pile of [...piles].reverse()) {
        if (pile.cards.every((card) => draggedKeys.has(card.key))) {
            continue;
        }
        const rect = pileRect(pile, library);
        const top = hasHeader(pile) ? rect.y - PileHeader : rect.y;
        if (point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= top && point.y <= rect.y + rect.height) {
            return { pileId: pile.id, index: Math.min(pile.cards.length, Math.max(0, Math.floor((point.y - rect.y) / PileStep) + 1)) };
        }
    }
    return null;
};
