'use client';
import React from 'react';
import {
    ICosmeticEntity,
    IRegisteredCosmetics,
    RegisteredCosmeticType
} from '../_components/_sharedcomponents/Preferences/Preferences.types';
import { ServerApiService } from '../_services/ServerApiService';
import {
    ILocalCosmetics,
    imageUrlOf,
    loadLocalCosmetics,
    LocalCosmeticsStorageKey,
    LocalCosmeticType,
    resizeImageFileAsync,
    saveLocalCosmetics,
} from '../_utils/localCosmetics';

type LocalImageUrls = Partial<Record<LocalCosmeticType, string>>;

interface CosmeticsContextProps {
    cosmetics: IRegisteredCosmetics;
    setCosmetics: React.Dispatch<React.SetStateAction<IRegisteredCosmetics>>;
    getCardback: (id?: string) => ICosmeticEntity;
    getBackground: (id?: string) => ICosmeticEntity;
    // getPlaymat: (id?: string) => ICosmeticEntity;
    fetchCosmetics: () => void;
    isContributor: boolean;

    /**
     * The card back and background this player uploaded (on a self-hosted server), kept in their browser and shown in
     * their own view alone (see localCosmetics.ts)
     */
    localCosmetics: ILocalCosmetics;

    /** a URL to draw each uploaded image from */
    localImageUrls: LocalImageUrls;

    /** a URL for each uploaded image the player uses, in place of the one the server sends for them */
    localImagesInUse: LocalImageUrls;

    /** resizes and keeps an uploaded image, and uses it; a LocalImageError says what was wrong with it */
    uploadLocalImageAsync: (type: LocalCosmeticType, file: File) => Promise<void>;
    setLocalImageInUse: (type: LocalCosmeticType, inUse: boolean) => void;
    removeLocalImage: (type: LocalCosmeticType) => void;
}

const defaultCosmetics: IRegisteredCosmetics = {
    cardbacks: [],
    backgrounds: [],
    // playmats: []
};

const CosmeticsContext = React.createContext<CosmeticsContextProps>({
    cosmetics: defaultCosmetics,
    setCosmetics: () => {},
    getCardback: () => ({ id: '', title: '', type: RegisteredCosmeticType.Cardback, path: '' }),
    getBackground: () => ({ id: '', title: '', type: RegisteredCosmeticType.Background, path: '' }),
    // getPlaymat: () => ({ id: '', title: '', type: RegisteredCosmeticType.Playmat, path: '' }),
    fetchCosmetics: () => {},
    isContributor: false,
    localCosmetics: {},
    localImageUrls: {},
    localImagesInUse: {},
    uploadLocalImageAsync: () => Promise.resolve(),
    setLocalImageInUse: () => {},
    removeLocalImage: () => {},
});

/** A URL to draw a kept image from, for as long as the image is kept */
const useImageUrl = (dataUrl?: string): string | undefined => {
    const [url, setUrl] = React.useState<string>();
    React.useEffect(() => {
        if (!dataUrl) {
            setUrl(undefined);
            return;
        }
        const created = imageUrlOf(dataUrl);
        setUrl(created);
        return () => {
            if (created.startsWith('blob:')) {
                URL.revokeObjectURL(created);
            }
        };
    }, [dataUrl]);
    return url;
};

export const CosmeticsProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [cosmetics, setCosmetics] = React.useState<IRegisteredCosmetics>(defaultCosmetics);
    const [isContributor, setIsContributor] = React.useState<boolean>(false);
    const [localCosmetics, setLocalCosmetics] = React.useState<ILocalCosmetics>({});
    const cardbackUrl = useImageUrl(localCosmetics.cardback?.image);
    const backgroundUrl = useImageUrl(localCosmetics.background?.image);
    const localImageUrls: LocalImageUrls = {
        ...(cardbackUrl ? { [LocalCosmeticType.Cardback]: cardbackUrl } : {}),
        ...(backgroundUrl ? { [LocalCosmeticType.Background]: backgroundUrl } : {}),
    };
    const localImagesInUse: LocalImageUrls = Object.fromEntries(Object.entries(localImageUrls)
        .filter(([type]) => localCosmetics[type as LocalCosmeticType]?.inUse));

    React.useEffect(() => {
        setLocalCosmetics(loadLocalCosmetics());
        // another tab of this browser changed them
        const onStorage = (event: StorageEvent) => {
            if (event.key === LocalCosmeticsStorageKey || event.key === null) {
                setLocalCosmetics(loadLocalCosmetics());
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    // read from storage first, so a change made in another tab is kept; an update that changes nothing writes nothing
    const updateLocalCosmetics = (update: (current: ILocalCosmetics) => ILocalCosmetics) => {
        const current = loadLocalCosmetics();
        const updated = update(current);
        if (updated !== current) {
            saveLocalCosmetics(updated);
            setLocalCosmetics(updated);
        }
    };

    const uploadLocalImageAsync = async (type: LocalCosmeticType, file: File) => {
        const image = await resizeImageFileAsync(file, type);
        updateLocalCosmetics((current) => ({ ...current, [type]: { image, inUse: true } }));
    };

    const setLocalImageInUse = (type: LocalCosmeticType, inUse: boolean) => {
        try {
            updateLocalCosmetics((current) => {
                const kept = current[type];
                return kept && kept.inUse !== inUse ? { ...current, [type]: { ...kept, inUse } } : current;
            });
        } catch (error) {
            console.error('Failed to save the choice of an uploaded image:', error);
        }
    };

    const removeLocalImage = (type: LocalCosmeticType) => {
        try {
            updateLocalCosmetics((current) => {
                if (!current[type]) {
                    return current;
                }
                const rest = { ...current };
                delete rest[type];
                return rest;
            });
        } catch (error) {
            console.error('Failed to remove an uploaded image:', error);
        }
    };
    const getCosmeticDefault = (type: RegisteredCosmeticType): ICosmeticEntity => {
        switch(type) {
            case RegisteredCosmeticType.Cardback:
                return cosmetics.cardbacks.find((cb) => cb.title === 'Default')!;
            case RegisteredCosmeticType.Background:
                return cosmetics.backgrounds.find((bg) => bg.title === 'Default')!;

            /* case RegisteredCosmeticType.Playmat:
                return { id: 'none', title: 'None', type: RegisteredCosmeticType.Playmat, path: '' };*/
            default:
                throw new Error('Invalid cosmetic type');
        }
    }
    const getCardback = (id?: string) => {
        if (!id) {
            return getCosmeticDefault(RegisteredCosmeticType.Cardback);
        }
        return cosmetics.cardbacks.find((cb) => cb.id === id) || getCosmeticDefault(RegisteredCosmeticType.Cardback);
    }
    const getBackground = (id?: string) => {
        if (!id) {
            return getCosmeticDefault(RegisteredCosmeticType.Background);
        }
        return cosmetics.backgrounds.find((bg) => bg.id === id) || getCosmeticDefault(RegisteredCosmeticType.Background);
    }

    /* const getPlaymat = (id?: string) => {
        if (!id) {
            return getCosmeticDefault(RegisteredCosmeticType.Playmat);
        }
        return cosmetics.playmats.find((pm) => pm.id === id) || getCosmeticDefault(RegisteredCosmeticType.Playmat);
    }*/

    const fetchCosmeticsAsync = React.useCallback(async () => {
        const data = await ServerApiService.getCosmeticsAsync();
        setIsContributor(data.isContributor);
        setCosmetics(data.cosmetics.reduce((acc: IRegisteredCosmetics, cosmetic) => {
            switch (cosmetic.type) {
                case RegisteredCosmeticType.Cardback:
                    acc.cardbacks.push(cosmetic);
                    break;
                case RegisteredCosmeticType.Background:
                    acc.backgrounds.push(cosmetic);
                    break;

                /* case RegisteredCosmeticType.Playmat:
                    acc.playmats.push(cosmetic);
                    break; */
            }
            return acc;
        }, { cardbacks: [], backgrounds: [] }));
    }, []);

    return (
        <CosmeticsContext.Provider value={{ cosmetics, setCosmetics,
            getCardback, getBackground, fetchCosmetics: fetchCosmeticsAsync, isContributor,
            localCosmetics, localImageUrls, localImagesInUse, uploadLocalImageAsync, setLocalImageInUse, removeLocalImage,
        }}>
            {children}
        </CosmeticsContext.Provider>
    );
};

export const useCosmetics = () => {
    const context = React.useContext(CosmeticsContext);
    if (!context) {
        throw new Error('useCosmetics must be used within a CosmeticsProvider');
    }
    return context;
};