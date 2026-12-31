import type { PointerEvent, ReactNode } from 'react';
import type { ILibraryCard, IPrinting } from '@/app/_utils/deckBuilder/cardLibrary';
import type { DropTarget, IDraftCard } from '@/app/_utils/deckBuilder/deckDraft';

/** What is being dragged: cards of the draft, a whole pile, or a card straight from the library */
export type DragPayload =
  | { from: 'draft'; cards: IDraftCard[]; pileId?: string } |
  { from: 'library'; cardId: string };

export enum PanelMode {
    Split = 'split',
    Table = 'table',
    Cards = 'cards',
}

export enum CardsView {
    Search = 'search',
    Binder = 'binder',
}

export enum ResultLayout {
    Grid = 'grid',
    List = 'list',
}

/** The places beside the table. The values are their names in a draft, and as drop areas and targets. */
export enum SideTray {
    Cut = 'cut',
    Drawer = 'drawer',
}

/** How the player has the page set up, kept in their browser */
export interface IDeckBuilderView {
    mode: PanelMode;

    /** The table's share of the page, in percent */
    split: number;
    zoom: number;
    cardsView: CardsView;
    resultLayout: ResultLayout;
    binderSet: string;

    /** Whether each side tray shows its cards */
    cutOpen: boolean;
    drawerOpen: boolean;
}

/** Where on the page something is dropped. The attribute `data-drop` names it in the page. */
export type DropArea = 'table' | 'tableRail' | `${SideTray}` | 'leader0' | 'leader1' | 'base' | 'cards';

export interface IOpenMenu {
    cardId: string;

    /** The copy in the draft, when the menu was opened on one */
    draftCard?: IDraftCard;
    x: number;
    y: number;
}

export interface IPreview {
    cardId: string;
    printing?: IPrinting;
    rect: DOMRect;
}

/** What the views of the library do with a card */
export interface ILibraryCardActions {
    onPress: (event: PointerEvent, card: ILibraryCard) => void;
    onPull: (card: ILibraryCard, element: Element) => void;
    onOpenMenu: (menu: IOpenMenu) => void;

    /** A mouse rests on a card (or leaves it), where the card is too small to read */
    onPreview: (preview: IPreview | null) => void;
}

export interface ICardFaceProps {
    card: ILibraryCard;
    artId?: string;
    printing?: IPrinting;
    unitSide?: boolean;
    highlighted?: boolean;
    children?: ReactNode;
}

export type { DropTarget };
