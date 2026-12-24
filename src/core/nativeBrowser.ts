import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface AetherBrowserPluginInterface {
  show(options: {
    url: string;
    x: number;
    y: number;
    width: number;
    height: number;
    adBlockEnabled?: boolean;
    forceReload?: boolean;
  }): Promise<void>;
  setBounds(options: { x: number; y: number; width: number; height: number }): Promise<void>;
  hide(): Promise<void>;
  goBack(): Promise<{ handled: boolean }>;
  goForward(): Promise<{ handled: boolean }>;
  reload(): Promise<void>;
  clearData(): Promise<void>;
  addListener(
    eventName: 'urlChange',
    listener: (data: { url: string; title: string; canGoBack: boolean; canGoForward: boolean }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'loading',
    listener: (data: { isLoading: boolean; progress: number }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'blocked',
    listener: (data: { domain: string; url: string }) => void,
  ): Promise<PluginListenerHandle>;
}

export const isAndroidNative =
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const AetherBrowser = registerPlugin<AetherBrowserPluginInterface>('AetherBrowser');
