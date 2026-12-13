import { useCallback, useSyncExternalStore } from 'react';

/**
 * Each player's own accessibility choices for the Twin Suns table, kept on their device (like a browser setting), so
 * they are the same signed in or not and need nothing from the server. Off until the player turns them on.
 */
export interface IClarityPreferences {

    /** An arrow from each attacker to what it attacks, and a dashed one from an ability to what it damages */
    arrows: boolean;
}

const STORAGE_KEY = 'twinSunsClarityPreferences';
const CHANGE_EVENT = 'twinSunsClarityPreferencesChanged';
const defaults: IClarityPreferences = { arrows: false };

let cachedText: string | null = null;
let cached: IClarityPreferences = defaults;

/** The player's choices, as stored on this device */
export const loadClarityPreferences = (): IClarityPreferences => {
    if (typeof window === 'undefined') {
        return defaults;
    }
    let text: string | null = null;
    try {
        text = window.localStorage.getItem(STORAGE_KEY);
    } catch {
        return defaults;
    }
    if (text !== cachedText) {
        cachedText = text;
        try {
            const stored = text ? JSON.parse(text) : {};
            cached = { arrows: stored?.arrows === true };
        } catch {
            cached = defaults;
        }
    }
    return cached;
};

/** Stores a change to the player's choices on this device, and tells every part of the page that reads them */
export const saveClarityPreferences = (change: Partial<IClarityPreferences>): void => {
    const next = { ...loadClarityPreferences(), ...change };
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
        // storage full or blocked: the choice lasts until the page is left
        cachedText = null;
        cached = next;
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
};

const subscribe = (listener: () => void): (() => void) => {
    window.addEventListener(CHANGE_EVENT, listener);
    window.addEventListener('storage', listener);
    return () => {
        window.removeEventListener(CHANGE_EVENT, listener);
        window.removeEventListener('storage', listener);
    };
};

/** The player's choices, and a way to change them; every component using it sees a change at once */
export const useClarityPreferences = (): [IClarityPreferences, (change: Partial<IClarityPreferences>) => void] => {
    const preferences = useSyncExternalStore(subscribe, loadClarityPreferences, () => defaults);
    const update = useCallback((change: Partial<IClarityPreferences>) => saveClarityPreferences(change), []);
    return [preferences, update];
};
