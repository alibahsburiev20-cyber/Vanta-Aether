import type { WallpaperId } from './types';

export interface WallpaperOption {
  id: WallpaperId;
  name: { ru: string; en: string };
  src?: string;
  isLight?: boolean;
}

export const WALLPAPERS: WallpaperOption[] = [
  { id: 'mountain', name: { ru: 'Горы', en: 'Mountains' }, src: './assets/bg-mountain.jpg' },
  { id: 'ocean', name: { ru: 'Океан', en: 'Ocean' }, src: './assets/bg-ocean.jpg' },
  { id: 'dunes', name: { ru: 'Дюны', en: 'Dunes' }, src: './assets/bg-dunes.jpg' },
  { id: 'aurora', name: { ru: 'Север', en: 'Arctic' }, src: './assets/bg-aurora.jpg' },
  { id: 'light', name: { ru: 'Облака', en: 'Clouds' }, src: './assets/bg-light.jpg', isLight: true },
  { id: 'none', name: { ru: 'Без фона', en: 'Plain' } },
];

export function resolveWallpaper(wallpaperId: WallpaperId | undefined, theme: string): WallpaperOption {
  const effectiveId: WallpaperId =
    wallpaperId ?? (theme === 'emerald' ? 'light' : 'mountain');
  return WALLPAPERS.find((w) => w.id === effectiveId) || WALLPAPERS[0];
}
