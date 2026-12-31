import { useSyncExternalStore } from 'react';
import { getOpenProfile, type IOpenProfile, onOpenProfileChange } from '@/app/_utils/profiles/openProfile';

/** The profile opened in this browser, if any */
export const useOpenProfile = (): IOpenProfile | null => useSyncExternalStore(onOpenProfileChange, getOpenProfile, () => null);
