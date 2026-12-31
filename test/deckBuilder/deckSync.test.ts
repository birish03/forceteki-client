import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDraft } from '@/app/_utils/deckBuilder/deckDraft';
import {
    closeOpenProfileAsync, copyFriendsDeckAsync, deleteDeck, hasChangesToUpload, openProfileAsync, syncDecksAsync, uploadChangesAsync,
} from '@/app/_utils/deckBuilder/deckSync';
import { deleteDraft, loadBuilderDeck, loadBuilderDecks, saveDraft } from '@/app/_utils/deckBuilder/draftStorage';
import { chooseDeckToPlay, listPlayableDecks } from '@/app/_utils/deckBuilder/playableDecks';
import { getOpenProfile } from '@/app/_utils/profiles/openProfile';
import { testLibrary } from './testLibrary';

interface IStoredDeck {
    version: number;
    deck: { id: string; name: string; updatedAt: number };
}

const library = testLibrary();
const luke = { id: 'luke', name: 'Luke', token: 'luke-token' };
const leia = { id: 'leia', name: 'Leia', token: 'leia-token' };

/** Answers as the server's `/api/profiles` routes do */
class FakeServer {
    public readonly decks = new Map<string, Map<string, IStoredDeck>>([['luke', new Map()], ['leia', new Map()]]);
    public isDown = false;

    /** Does what it is asked, but the answer never arrives */
    public losesAnswers = false;
    public refuses: string | null = null;

    public answer(url: string, init: RequestInit): Response {
        const respond = (status: number, body: object) => {
            if (this.losesAnswers && init.method === 'PUT') {
                throw new TypeError('Failed to fetch');
            }
            return new Response(JSON.stringify({ success: status === 200, ...body }), { status });
        };
        if (this.isDown) {
            throw new TypeError('Failed to fetch');
        }
        const ownId = String(new Headers(init.headers).get('X-Profile-Token')).replace('-token', '');
        const own = this.decks.get(ownId);
        if (!own) {
            return respond(401, { message: 'Not signed in' });
        }
        const [first, , deckId] = url.split('/api/profiles/')[1].split('/');
        const body = init.body ? JSON.parse(String(init.body)) : {};
        if (first === 'decks') {
            return respond(200, {
                ownId,
                profiles: [...this.decks].map(([id, decks]) => ({
                    id, name: id, decks: [...decks.values()].map(({ version, deck }) => ({ id: deck.id, name: deck.name, updatedAt: deck.updatedAt, version })),
                })),
            });
        }
        if (init.method === 'GET') {
            const stored = this.decks.get(first)?.get(deckId);
            return stored ? respond(200, stored) : respond(404, {});
        }
        if (deckId === undefined) {
            return respond(200, {});
        }
        if (deckId === this.refuses) {
            return respond(413, { message: 'Too large' });
        }
        const version = own.get(deckId)?.version ?? 0;
        if (body.baseVersion !== version) {
            return respond(409, { message: 'Changed elsewhere' });
        }
        if (init.method === 'DELETE') {
            own.delete(deckId);
            return respond(200, {});
        }
        own.set(deckId, { version: version + 1, deck: body.deck });
        return respond(200, { version: version + 1 });
    }
}

let server: FakeServer;
let stored: Record<string, Record<string, string>>;

/** Does something in the browser of one device, which has a storage of its own */
const onDeviceAsync = async <TResult>(device: string, work: () => TResult | Promise<TResult>): Promise<TResult> => {
    localStorage.clear();
    Object.entries(stored[device] ?? {}).forEach(([key, value]) => localStorage.setItem(key, value));
    try {
        return await work();
    } finally {
        stored[device] = Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)!]));
    }
};

const save = (id: string, name: string, updatedAt: number) => saveDraft({ ...createDraft(name), id, updatedAt }, library);
const names = () => loadBuilderDecks().map((deck) => deck.name).sort();
const namesOnServer = (profileId = 'luke') => [...server.decks.get(profileId)!.values()].map(({ deck }) => deck.name).sort();

/** One deck, the same on both devices and the server */
const shareDeckAsync = async () => {
    await onDeviceAsync('pc', async () => {
        save('a', 'Rebels', 1);
        await openProfileAsync(luke);
    });
    await onDeviceAsync('phone', () => openProfileAsync(luke));
};

beforeEach(() => {
    server = new FakeServer();
    stored = {};
    localStorage.clear();
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => server.answer(url, init));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('Decks on several devices', () => {
    it('go into the profile when it is opened, and come out on another device', async () => {
        await shareDeckAsync();

        expect(namesOnServer()).toEqual(['Rebels']);
        expect(await onDeviceAsync('phone', names)).toEqual(['Rebels']);
    });

    it('follow a change made on either', async () => {
        await shareDeckAsync();
        await onDeviceAsync('phone', async () => {
            save('a', 'Rebels 2', 2);
            expect(hasChangesToUpload('a')).toBe(true);
            await uploadChangesAsync('a');
            expect(hasChangesToUpload('a')).toBe(false);
        });

        expect(await onDeviceAsync('pc', async () => {
            await syncDecksAsync();
            return names();
        })).toEqual(['Rebels 2']);
    });

    it('are both kept when a deck was changed on two devices', async () => {
        await shareDeckAsync();
        await onDeviceAsync('phone', async () => {
            save('a', 'From the phone', 2);
            await uploadChangesAsync('a');
        });
        const result = await onDeviceAsync('pc', async () => {
            save('a', 'From the PC', 3);
            const kept = await uploadChangesAsync('a');
            expect(loadBuilderDeck('a')?.name).toBe('From the phone');
            expect(names()).toEqual([expect.stringMatching(/^From the PC \(changed /), 'From the phone']);
            return kept;
        });

        expect(result?.keptBoth).toEqual(['From the PC']);
        expect(namesOnServer()).toEqual([expect.stringMatching(/^From the PC \(changed /), 'From the phone']);

        // and nothing more is made of it afterwards
        await onDeviceAsync('pc', syncDecksAsync);
        await onDeviceAsync('phone', async () => {
            await syncDecksAsync();
            expect(names()).toHaveLength(2);
        });
        expect(namesOnServer()).toHaveLength(2);
    });

    it('are deleted everywhere, unless changed elsewhere since', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            save('b', 'Empire', 1);
            await syncDecksAsync();
        });
        await onDeviceAsync('phone', async () => {
            await syncDecksAsync();
            save('b', 'Empire 2', 2);
            await uploadChangesAsync('b');
        });
        await onDeviceAsync('pc', async () => {
            deleteDeck('a');
            deleteDeck('b');
            expect(names()).toEqual([]);
            await syncDecksAsync();
            expect(names()).toEqual(['Empire 2']);
        });

        expect(namesOnServer()).toEqual(['Empire 2']);
        await onDeviceAsync('phone', async () => {
            await syncDecksAsync();
            expect(names()).toEqual(['Empire 2']);
        });
    });

    it('wait for a server that can\'t be reached, deletions too', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            server.isDown = true;
            save('b', 'Built offline', 5);
            deleteDeck('a');
            await expect(syncDecksAsync()).rejects.toThrow();
            expect(names()).toEqual(['Built offline']);

            server.isDown = false;
            await syncDecksAsync();
        });
        expect(namesOnServer()).toEqual(['Built offline']);
    });

    it('aren\'t taken for changed twice when only the server\'s answer was lost', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            save('a', 'Rebels 2', 2);
            server.losesAnswers = true;
            await expect(uploadChangesAsync('a')).rejects.toThrow();
            server.losesAnswers = false;

            save('a', 'Rebels 3', 3);
            expect((await syncDecksAsync())?.keptBoth).toEqual([]);
            expect(names()).toEqual(['Rebels 3']);
        });
        expect(namesOnServer()).toEqual(['Rebels 3']);
    });

    it('aren\'t held up by one the server refuses', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            server.refuses = 'big';
            save('big', 'Too big', 9);
            save('b', 'Empire', 2);
            await expect(syncDecksAsync()).rejects.toThrow('Too large');
        });
        expect(namesOnServer()).toEqual(['Empire', 'Rebels']);
    });
});

describe('Closing a profile', () => {
    it('takes its decks out of the browser, but not one that isn\'t safe on the server', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            server.refuses = 'big';
            save('big', 'Too big', 9);
            await closeOpenProfileAsync();

            expect(getOpenProfile()).toBeNull();
            expect(names()).toEqual(['Too big']);
        });
        expect(namesOnServer()).toEqual(['Rebels']);
    });

    it('waits until the server can be reached', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            server.isDown = true;
            await expect(closeOpenProfileAsync()).rejects.toThrow();
            expect(getOpenProfile()?.id).toBe('luke');
            expect(names()).toEqual(['Rebels']);
        });
    });

    it('leaves a profile\'s decks out of the next one opened in the same browser', async () => {
        await shareDeckAsync();
        await onDeviceAsync('pc', async () => {
            // as when the host deleted the profile's sign-ins
            localStorage.removeItem('profile');
            save('mine', 'Leia\'s own', 4);
            await openProfileAsync(leia);
            expect(names()).toEqual(['Leia\'s own']);
        });
        expect(namesOnServer('leia')).toEqual(['Leia\'s own']);
        expect(namesOnServer('luke')).toEqual(['Rebels']);
    });
});

describe('A friend\'s deck', () => {
    it('is copied, and changing the copy leaves it alone', async () => {
        await shareDeckAsync();
        await onDeviceAsync('leia\'s', async () => {
            await openProfileAsync(leia);
            const copy = await copyFriendsDeckAsync({ id: 'luke', name: 'Luke' }, 'a');
            expect(copy).toMatchObject({ name: 'Rebels (from Luke)', decklist: { metadata: { name: 'Rebels (from Luke)' } } });
            save(copy.id, 'Changed', Date.now());
            await syncDecksAsync();
        });
        expect(namesOnServer('leia')).toEqual(['Changed']);
        expect(namesOnServer('luke')).toEqual(['Rebels']);
    });
});

describe('Decks for the lobby', () => {
    it('are the finished ones, with the decklist the lobby takes', () => {
        save('half', 'Half a deck', 2);
        save('a', 'Rebels', 1);
        const saved = loadBuilderDeck('a')!;
        const decklist = { ...saved.decklist, leader: { id: 'SOR_001', count: 1 }, base: { id: 'SOR_020', count: 1 } };
        localStorage.setItem('deckBuilder.drafts', JSON.stringify({ half: loadBuilderDeck('half'), a: { ...saved, isReady: true, decklist } }));

        const listed = listPlayableDecks();
        expect(listed.map((deck) => deck.name)).toEqual(['Rebels']);
        expect(JSON.parse(listed[0].deckLink)).toEqual(decklist);

        expect(chooseDeckToPlay('a')).toBe(true);
        expect(localStorage.getItem('selectedSavedDeck')).toBe(listed[0].deckID);
    });
});

describe('Without a profile', () => {
    it('decks stay in this browser', async () => {
        save('a', 'Rebels', 1);
        expect(await syncDecksAsync()).toBeNull();
        expect(await uploadChangesAsync('a')).toBeNull();
        expect(names()).toEqual(['Rebels']);
        deleteDraft('a');
        expect(names()).toEqual([]);
    });
});
