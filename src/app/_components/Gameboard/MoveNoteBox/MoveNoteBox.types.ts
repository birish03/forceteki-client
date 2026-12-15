/** The two kinds of note (forceteki's `MoveNoteKind`) */
export enum MoveNoteKind {

    /** Why the player is about to make their next move: the server adds the move once they make it */
    Mine = 'mine',

    /** What a bot's last move should have been: the server keeps the bots' last moves with it */
    BotMove = 'botMove',
}

export interface IMoveNoteFormProps {
    onSend: (kind: MoveNoteKind, text: string) => void;
}
