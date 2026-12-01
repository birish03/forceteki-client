import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';

export type IParticipantType = 'player' | 'opponent';

export interface IParticipant {
    id: string;
    name: string;
    type: IParticipantType;
    initiative: boolean | null;
    deckSize: number;
    cards: ICardData[];
    fullDeck: ICardData[];
}

/** Who is watching the game, merged into every gamestate by the server's Lobby (absent from older servers). */
export interface ISpectatorSummary {
    count: number;
}

export interface IChatDrawerProps {
    sidebarOpen: boolean;
    toggleSidebar: () => void;
    preferenceToggle: () => void;
}

export interface IPlayerCardTrayProps {
    trayPlayer: string;
}

export interface IOpponentCardTrayProps {
    trayPlayer: string;
}

export interface IBoardProps {
    sidebarOpen: boolean;
    // the opponent shown opposite the player; defaults to the only opponent (Twin Suns passes the one the player chose)
    opponentId?: string;
}

export interface ITwinSunsOpponentPanelsProps {
    opponentIds: string[];
    focusedOpponentId: string;
    onFocus: (opponentId: string) => void;
}

export interface IDeckDiscardProps {
    trayPlayer: string;
    cardback?: string;
}

export interface IResourcesProps {
    trayPlayer: string;
}

export interface ICreditsProps {
    trayPlayer: string;
}

export interface IUnitsBoardProps {
    sidebarOpen: boolean;
    arena: string;
    // the opponent whose units are shown opposite the player's; defaults to the only opponent
    opponentId?: string;
}

export interface IPlayerHandProps {
    cards: ICardData[];
    clickDisabled?: boolean;
    allowHover?: boolean;
    maxCardOverlapPercent?: number; 
    scrollbarEnabled?: boolean;
    cardback?: string;
    showCardCount?: boolean;
}
