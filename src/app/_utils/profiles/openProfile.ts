/** The profile opened in this browser. The token is what shows the server so, from then on without the picture lock. */
export interface IOpenProfile {
    id: string;
    name: string;
    token: string;
}

const StorageKey = 'profile';
const listeners = new Set<() => void>();

// the same object for the same stored text, so that a component can tell whether it changed
let lastRead: { stored: string | null; profile: IOpenProfile | null } = { stored: null, profile: null };

export const getOpenProfile = (): IOpenProfile | null => {
    try {
        const stored = localStorage.getItem(StorageKey);
        if (stored !== lastRead.stored) {
            const profile = JSON.parse(stored ?? 'null') as Partial<IOpenProfile> | null;
            const isWhole = typeof profile?.id === 'string' && typeof profile.name === 'string' && typeof profile.token === 'string';
            lastRead = { stored, profile: isWhole ? profile as IOpenProfile : null };
        }
        return lastRead.profile;
    } catch {
        return null;
    }
};

/** Keeps the profile open in this browser, or closes it here with null */
export const setOpenProfile = (profile: IOpenProfile | null): void => {
    try {
        if (profile) {
            localStorage.setItem(StorageKey, JSON.stringify(profile));
        } else {
            localStorage.removeItem(StorageKey);
        }
    } catch {
        // a browser without storage has no decks to keep either
    }
    listeners.forEach((listener) => listener());
};

/** Calls back when a profile is opened or closed, in this tab or another */
export const onOpenProfileChange = (listener: () => void): (() => void) => {
    listeners.add(listener);
    window.addEventListener('storage', listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', listener);
    };
};
