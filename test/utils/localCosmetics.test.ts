import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    checkUploadFile,
    drawRegionFor,
    imageUrlOf,
    loadLocalCosmetics,
    LocalCosmeticsStorageKey,
    LocalCosmeticType,
    LocalImageError,
    MaxUploadBytes,
    saveLocalCosmetics,
} from '@/app/_utils/localCosmetics';

// the four bytes "RIFF", which start a WebP file
const webp = 'data:image/webp;base64,UklGRg==';

// The size a player's own card back or background is kept at (they never leave the browser, so they are kept small)
describe('drawRegionFor', () => {
    it('cuts a card back from the middle of a wide image, in the shape of a card', () => {
        const region = drawRegionFor(2000, 1000, LocalCosmeticType.Cardback);

        expect(region.sh).toBe(1000);
        expect(region.sw).toBeCloseTo(1000 * 400 / 560);
        expect(region.sx).toBeCloseTo((2000 - region.sw) / 2);
        expect(region.sy).toBe(0);
        expect([region.width, region.height]).toEqual([400, 560]);
    });

    it('cuts a card back from the middle of a tall image', () => {
        const region = drawRegionFor(800, 2000, LocalCosmeticType.Cardback);

        expect(region.sw).toBe(800);
        expect(region.sh).toBeCloseTo(1120);
        expect(region.sy).toBeCloseTo(440);
        expect([region.width, region.height]).toEqual([400, 560]);
    });

    it('does not scale a small card back up', () => {
        expect(drawRegionFor(200, 280, LocalCosmeticType.Cardback)).toMatchObject({ width: 200, height: 280 });
    });

    it('keeps a background whole, scaled down to fit', () => {
        expect(drawRegionFor(4000, 3000, LocalCosmeticType.Background)).toEqual({ sx: 0, sy: 0, sw: 4000, sh: 3000, width: 1440, height: 1080 });
        expect(drawRegionFor(1280, 720, LocalCosmeticType.Background)).toMatchObject({ width: 1280, height: 720 });
    });
});

describe('checkUploadFile', () => {
    it('takes an image', () => {
        expect(() => checkUploadFile({ type: 'image/png', size: 1000 })).not.toThrow();
    });

    it('refuses another kind of file, or one too large, saying why', () => {
        expect(() => checkUploadFile({ type: 'application/pdf', size: 1000 })).toThrow(LocalImageError);
        expect(() => checkUploadFile({ type: 'image/jpeg', size: MaxUploadBytes + 1 })).toThrow(/too large/);
    });
});

describe('The images kept in the browser', () => {
    afterEach(() => localStorage.clear());

    it('are kept and read back', () => {
        saveLocalCosmetics({ cardback: { image: webp, inUse: true } });

        expect(loadLocalCosmetics()).toEqual({ cardback: { image: webp, inUse: true } });
    });

    it('leave out anything that is not an image kept by this page', () => {
        localStorage.setItem(LocalCosmeticsStorageKey, JSON.stringify({
            cardback: { image: 'https://example.com/sleeve.png', inUse: true },
            background: { image: webp, inUse: 'yes' },
            playmat: { image: webp, inUse: true },
        }));

        expect(loadLocalCosmetics()).toEqual({ background: { image: webp, inUse: false } });
    });

    it('are none when the storage holds something unreadable', () => {
        localStorage.setItem(LocalCosmeticsStorageKey, '{not json');

        expect(loadLocalCosmetics()).toEqual({});
    });

    it('say so when the browser has no room for them', () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('full', 'QuotaExceededError');
        });

        expect(() => saveLocalCosmetics({ cardback: { image: webp, inUse: true } })).toThrow(LocalImageError);
    });
});

describe('imageUrlOf', () => {
    const createObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    afterEach(() => {
        if (createObjectURL) {
            Object.defineProperty(URL, 'createObjectURL', createObjectURL);
        } else {
            Reflect.deleteProperty(URL, 'createObjectURL');
        }
    });

    it('makes a blob URL of the image\'s bytes', () => {
        const blobs: Blob[] = [];
        Object.defineProperty(URL, 'createObjectURL', {
            configurable: true,
            value: (blob: Blob) => {
                blobs.push(blob);
                return 'blob:kept-image';
            },
        });

        expect(imageUrlOf(webp)).toBe('blob:kept-image');
        expect(blobs[0].type).toBe('image/webp');
        expect(blobs[0].size).toBe(4);
    });

    it('is the data URL itself where the browser has no blob URLs', () => {
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: undefined });

        expect(imageUrlOf(webp)).toBe(webp);
    });
});
