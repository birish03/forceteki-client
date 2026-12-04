import type { ICosmeticsPreferences } from '@/app/_contexts/UserTypes';

/**
 * A self-hosted server: a private server for a group of friends (the Twin Suns fork's HOSTING.md), built with
 * NEXT_PUBLIC_SELF_HOSTED=true. Nobody signs in; each player picks a nickname, kept in their browser.
 */
export const isSelfHosted = (): boolean => process.env.NEXT_PUBLIC_SELF_HOSTED === 'true';

/** The site's name: Karabast, or on a self-hosted server a placeholder until the group picks a name (roadmap 7a.3) */
export const SiteName = process.env.NEXT_PUBLIC_SELF_HOSTED === 'true' ? 'Twin Suns' : 'Karabast';

const NicknameStorageKey = 'nickname';

/** The same rules the engine applies (`AnonymousUser.normalizeNickname`), so the player hears about a problem at once */
export const NicknameLength = { min: 2, max: 20 };

/** The nickname as it will be used (spaces trimmed and collapsed), or an explanation of what is wrong with it */
export const checkNickname = (nickname: string): { nickname: string } | { error: string } => {
    const normalized = nickname.trim().replace(/\s+/g, ' ');
    if (normalized.length < NicknameLength.min || normalized.length > NicknameLength.max) {
        return { error: `Use ${NicknameLength.min} to ${NicknameLength.max} characters.` };
    }
    if (!(/^[\p{L}\p{N} _.'-]+$/u).test(normalized)) {
        return { error: 'Use letters, numbers, spaces and _ - . \' only.' };
    }
    return { nickname: normalized };
};

/** The nickname saved in this browser, if any (the server still checks it, including for profanity) */
export const getStoredNickname = (): string | null => {
    try {
        const stored = localStorage.getItem(NicknameStorageKey);
        if (!stored) {
            return null;
        }
        const checked = checkNickname(stored);
        return 'nickname' in checked ? checked.nickname : null;
    } catch {
        return null;
    }
};

export const storeNickname = (nickname: string): void => {
    try {
        localStorage.setItem(NicknameStorageKey, nickname);
    } catch {
        // private browsing without storage: the nickname lasts until the page is closed
    }
};

/**
 * What an anonymous player's identity carries on a self-hosted server: their nickname, and the card back, background and
 * card art they chose (kept in this browser's preferences, `cosmetics`). The server checks them all.
 */
export const anonymousIdentityFields = (cosmetics?: ICosmeticsPreferences): { nickname?: string, cosmetics?: ICosmeticsPreferences } => {
    if (!isSelfHosted()) {
        return {};
    }
    const nickname = getStoredNickname();
    const chosen = cosmetics && (cosmetics.cardback || cosmetics.background || cosmetics.cardArt)
        ? { cardback: cosmetics.cardback, background: cosmetics.background, cardArt: cosmetics.cardArt }
        : undefined;
    return {
        ...(nickname ? { nickname } : {}),
        ...(chosen ? { cosmetics: chosen } : {}),
    };
};
