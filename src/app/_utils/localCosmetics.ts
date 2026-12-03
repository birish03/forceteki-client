/**
 * The card back and table background a player uploads on a self-hosted server. They never leave the player's browser:
 * each image is resized there, kept in its storage, and shown in that player's own view alone. Everyone else at the
 * table sees the default card back; a card back chosen from the server's catalogue is the one they all see.
 */

/** What a player can upload an image of (the same names as the cosmetics in their preferences) */
export enum LocalCosmeticType {
    Cardback = 'cardback',
    Background = 'background',
}

export interface ILocalCosmetic {

    /** the resized image, as a base64 data URL */
    image: string;

    /** whether the player uses it, rather than one from the server's catalogue */
    inUse: boolean;
}

export type ILocalCosmetics = Partial<Record<LocalCosmeticType, ILocalCosmetic>>;

export const LocalCosmeticsStorageKey = 'localCosmetics';

/**
 * How large each kind of image is kept. A card back is cut to the shape of a card (from the middle of the image); a
 * background is kept whole, scaled down to fit. Neither is scaled up.
 */
export const LocalImageSizes: Record<LocalCosmeticType, { width: number, height: number, crop: boolean }> = {
    [LocalCosmeticType.Cardback]: { width: 400, height: 560, crop: true },
    [LocalCosmeticType.Background]: { width: 1920, height: 1080, crop: false },
};

/** The largest image file a player can pick (it is kept far smaller) */
export const MaxUploadBytes = 20 * 1024 * 1024;

/** The longest a kept image may be, so both fit in the browser's storage beside the player's decks */
export const MaxStoredImageLength = 1_500_000;

/** A problem with an upload, in words the player can act on */
export class LocalImageError extends Error {}

/** The part of an image that is drawn (`sx`…`sh`), and the size it is drawn at */
export interface IDrawRegion {
    sx: number;
    sy: number;
    sw: number;
    sh: number;
    width: number;
    height: number;
}

export const drawRegionFor = (imageWidth: number, imageHeight: number, type: LocalCosmeticType): IDrawRegion => {
    const { width: maxWidth, height: maxHeight, crop } = LocalImageSizes[type];
    if (!crop) {
        const scale = Math.min(1, maxWidth / imageWidth, maxHeight / imageHeight);
        return {
            sx: 0, sy: 0, sw: imageWidth, sh: imageHeight,
            width: Math.max(1, Math.round(imageWidth * scale)),
            height: Math.max(1, Math.round(imageHeight * scale)),
        };
    }

    // the largest region from the middle of the image in the shape of the target
    const targetRatio = maxWidth / maxHeight;
    const isWider = imageWidth / imageHeight > targetRatio;
    const sw = isWider ? imageHeight * targetRatio : imageWidth;
    const sh = isWider ? imageHeight : imageWidth / targetRatio;
    const width = Math.max(1, Math.round(Math.min(maxWidth, sw)));
    return {
        sx: (imageWidth - sw) / 2,
        sy: (imageHeight - sh) / 2,
        sw,
        sh,
        width,
        height: Math.max(1, Math.round(width / targetRatio)),
    };
};

const loadImageAsync = (file: File): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
    };
    image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new LocalImageError('That file could not be read as an image.'));
    };
    image.src = url;
});

/** The canvas as WebP (or JPEG, in a browser that cannot write WebP), lowering the quality until it is small enough */
const encodeCanvas = (canvas: HTMLCanvasElement): string => {
    for (const quality of [0.85, 0.7, 0.55]) {
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length <= MaxStoredImageLength) {
            return dataUrl;
        }
    }
    throw new LocalImageError('That image is too detailed to keep in the browser. Try a simpler or smaller one.');
};

/** Checks a picked file before it is read, so the player hears about the wrong kind of file at once */
export const checkUploadFile = (file: Pick<File, 'type' | 'size'>): void => {
    if (!file.type.startsWith('image/')) {
        throw new LocalImageError('Choose an image file (PNG, JPEG, WebP or GIF).');
    }
    if (file.size > MaxUploadBytes) {
        throw new LocalImageError(`That file is too large. Choose an image under ${MaxUploadBytes / (1024 * 1024)} MB.`);
    }
};

/** Resizes a picked image for keeping, as a data URL (see {@link LocalImageSizes}) */
export const resizeImageFileAsync = async (file: File, type: LocalCosmeticType): Promise<string> => {
    checkUploadFile(file);
    const image = await loadImageAsync(file);
    const region = drawRegionFor(image.naturalWidth, image.naturalHeight, type);
    const canvas = document.createElement('canvas');
    canvas.width = region.width;
    canvas.height = region.height;
    const context = canvas.getContext('2d');
    if (!context) {
        throw new LocalImageError('This browser cannot resize images.');
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, region.sx, region.sy, region.sw, region.sh, 0, 0, region.width, region.height);
    return encodeCanvas(canvas);
};

const isKeptImage = (image: unknown): image is string =>
    typeof image === 'string' && (/^data:image\/[a-z+.-]+;base64,/).test(image) && image.length <= MaxStoredImageLength;

/** The images kept in this browser (anything that is not one is ignored) */
export const loadLocalCosmetics = (): ILocalCosmetics => {
    try {
        const stored: unknown = JSON.parse(localStorage.getItem(LocalCosmeticsStorageKey) ?? '{}');
        const kept: ILocalCosmetics = {};
        for (const type of Object.values(LocalCosmeticType)) {
            const entry: unknown = stored && typeof stored === 'object' ? Reflect.get(stored, type) : undefined;
            const image: unknown = entry && typeof entry === 'object' ? Reflect.get(entry, 'image') : undefined;
            if (isKeptImage(image)) {
                kept[type] = { image, inUse: Reflect.get(entry as object, 'inUse') === true };
            }
        }
        return kept;
    } catch {
        return {};
    }
};

/** Keeps the images in this browser; a {@link LocalImageError} when its storage has no room for them */
export const saveLocalCosmetics = (cosmetics: ILocalCosmetics): void => {
    try {
        localStorage.setItem(LocalCosmeticsStorageKey, JSON.stringify(cosmetics));
    } catch {
        throw new LocalImageError('The browser has no room to keep that image. Remove your other image, or try a smaller one.');
    }
};

/**
 * A URL to draw a kept image from: a short blob URL (revoke it when done), or, where the browser has no blob URLs, the
 * data URL itself.
 */
export const imageUrlOf = (dataUrl: string): string => {
    if (typeof URL.createObjectURL !== 'function') {
        return dataUrl;
    }
    const comma = dataUrl.indexOf(',');
    const mimeType = (/^data:([^;,]+)/).exec(dataUrl)?.[1] ?? 'application/octet-stream';
    const bytes = Uint8Array.from(atob(dataUrl.slice(comma + 1)), (char) => char.charCodeAt(0));
    return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
};
