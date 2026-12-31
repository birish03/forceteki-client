import { getOpenProfile, type IOpenProfile, setOpenProfile } from './openProfile';

export interface IListedProfile {
    id: string;
    name: string;

    /** The host has reset its lock, so whoever opens it picks a new one */
    needsNewLock: boolean;
}

export interface ILockCard {
    id: string;
    name: string;
}

export interface IProfileList {

    /** Whether this server keeps profiles at all */
    isAvailable: boolean;
    profiles: IListedProfile[];
    lockCards: ILockCard[];
}

/** What the server lists of a deck, without opening it */
export interface IDeckSummary {
    id: string;
    name: string;
    updatedAt: number;
    version: number;
    leaders: string[];
    base: string | null;
    cardCount: number;
    isReady: boolean;
}

export interface IProfileDecks {
    id: string;
    name: string;
    decks: IDeckSummary[];
}

/** An answer other than yes, in the server's words */
export class ProfileError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

const callAsync = async <TAnswer>(method: Method, path: string, body?: object, options: { token?: string; keepalive?: boolean } = {}): Promise<TAnswer> => {
    const { token, keepalive } = options;
    const response = await fetch(`${process.env.NEXT_PUBLIC_ROOT_URL}/api/profiles${path}`, {
        method,
        cache: 'no-store',
        keepalive,
        headers: {
            ...(body ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { 'X-Profile-Token': token } : {}),
        },
        body: body && JSON.stringify(body),
    });
    const answer = await response.json().catch(() => null);
    if (!response.ok || !answer?.success) {
        if (response.status === 401 && token && getOpenProfile()?.token === token) {
            // deleted by the host, or signed out as one device too many
            setOpenProfile(null);
        }
        throw new ProfileError(answer?.message ?? `The server answered ${response.status}`, response.status);
    }
    return answer as TAnswer;
};

export const fetchProfilesAsync = (): Promise<IProfileList> => callAsync('GET', '');

export const createProfileAsync = async (name: string, picks: string[]): Promise<IOpenProfile> =>
    (await callAsync<{ profile: IOpenProfile }>('POST', '', { name, picks })).profile;

export const unlockProfileAsync = async (profileId: string, picks: string[]): Promise<IOpenProfile> =>
    (await callAsync<{ profile: IOpenProfile }>('POST', `/${profileId}/open`, { picks })).profile;

export const closeProfileAsync = (token: string): Promise<unknown> => callAsync('POST', '/own/close', {}, { token });

export const changeLockAsync = (token: string, picks: string[]): Promise<unknown> => callAsync('PUT', '/own/lock', { picks }, { token });

/** Every profile's decks, the player's own among them */
export const fetchDeckListAsync = (token: string): Promise<{ ownId: string; profiles: IProfileDecks[] }> => callAsync('GET', '/decks', undefined, { token });

export const fetchDeckAsync = (token: string, profileId: string, deckId: string): Promise<{ deck: unknown; version: number }> =>
    callAsync('GET', `/${profileId}/decks/${deckId}`, undefined, { token });

/** Saves a deck over version `baseVersion` (0: a new one) and returns its new version. Status 409 if it is at another version. */
export const uploadDeckAsync = async (token: string, deck: { id: string }, baseVersion: number, keepalive = false): Promise<number> =>
    (await callAsync<{ version: number }>('PUT', `/own/decks/${deck.id}`, { deck, baseVersion }, { token, keepalive })).version;

export const deleteUploadedDeckAsync = (token: string, deckId: string, baseVersion: number): Promise<unknown> =>
    callAsync('DELETE', `/own/decks/${deckId}`, { baseVersion }, { token });
