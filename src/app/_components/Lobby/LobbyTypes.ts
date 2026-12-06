import { IServerCardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { BotDifficulty } from '@/app/_constants/constants';

export interface IPlayersProps {
    isLobbyView?: boolean;
}

export interface IDeckSelectionCardProps {
    readyStatus: boolean;
    owner: boolean;
}

export interface IBo3ScoreCardProps {
    readyStatus: boolean;
    owner: boolean;
}

// Alias for backwards compatibility
export type ISetUpProps = IDeckSelectionCardProps;

export interface ILobbyDeckData {
    leader: IServerCardData[];
    base: IServerCardData[];
    deckCards: IServerCardData[];
    sideboard: IServerCardData[];
}

export interface ILobbyUserProps {
    id: string;
    username: string;
    ready: boolean;
    deck: ILobbyDeckData;

    /** A bot the lobby's owner seated (on a server with bots): it has no client, and is always ready */
    isBot?: boolean;

    /** How well the bot plays, if this is a bot (`BotDifficulty`) */
    botStrategy?: BotDifficulty;

    /** The player's team, in a lobby whose owner turned on 2v2 Twin Suns teams */
    team?: LobbyTeam;
}

/** A team in a 2v2 Twin Suns lobby: teammates sit across from each other, so turns alternate teams */
export enum LobbyTeam {
    One = 1,
    Two = 2,
}