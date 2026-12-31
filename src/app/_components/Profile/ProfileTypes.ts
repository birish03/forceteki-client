import type { ILockCard } from '@/app/_utils/profiles/profileApi';

/** How many cards a picture lock is: the server's rule (`lockLength` in forceteki's `server/profiles/LockCards.ts`) */
export const LockLength = 3;

export interface ILockPickerProps {
    cards: ILockCard[];

    /** The ids of the cards picked so far, in order */
    picks: string[];
    onChange: (picks: string[]) => void;
    isDisabled?: boolean;
}

export interface IProfileDialogProps {
    isOpen: boolean;
    onClose: () => void;

    /** The name to suggest for a new profile */
    nickname: string;

    /** Something the player should know once the dialog has gone */
    onMessage?: (message: string) => void;

    /** The profile was opened or made here, and its decks are in this browser */
    onOpened?: (name: string) => void;

    /** The profile was closed, and its decks are gone from this browser */
    onClosed?: () => void;
}
