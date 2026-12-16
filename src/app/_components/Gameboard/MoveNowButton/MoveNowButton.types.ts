export interface IMoveNowPillProps {

    /** The name of the bot thinking about its move */
    botName: string;

    /** Asks the server to have the bot make its move now */
    onMoveNow: () => void;
}
