import { contextBridge, ipcRenderer } from 'electron';
import type {
  BookmarkItem,
  HistoryEntry,
  OrbitId,
  SearchLens,
  ShieldEvent,
  VantaElectronAPI,
  VantaSettings,
} from '../src/core/types';

const api: VantaElectronAPI = {
  isElectron: true,
  platform: process.platform,
  appVersion: process.env.npm_package_version || '0.1.0',

  search: (query: string, lens: SearchLens, antiSeoLevel?: VantaSettings['antiSeoLevel']) =>
    ipcRenderer.invoke('aether:search', query, lens, antiSeoLevel),

  suggest: (query: string) => ipcRenderer.invoke('aether:suggest', query),

  fetchReader: (url: string) => ipcRenderer.invoke('aether:reader', url),

  getVault: () => ipcRenderer.invoke('vault:get'),

  saveSettings: (settings: VantaSettings) => ipcRenderer.invoke('vault:save-settings', settings),

  addBookmark: (item: Omit<BookmarkItem, 'id' | 'createdAt'>) =>
    ipcRenderer.invoke('vault:add-bookmark', item),

  removeBookmark: (id: string) => ipcRenderer.invoke('vault:remove-bookmark', id),

  recordHistory: (item: Omit<HistoryEntry, 'id' | 'visitedAt'>) =>
    ipcRenderer.invoke('vault:record-history', item),

  clearHistory: (orbit?: OrbitId) => ipcRenderer.invoke('vault:clear-history', orbit),

  vaporizeGhost: () => ipcRenderer.invoke('orbit:vaporize-ghost'),

  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),

  windowAction: (action: 'minimize' | 'maximize' | 'close') =>
    ipcRenderer.invoke('window:action', action),

  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),

  onShieldEvent: (callback: (event: ShieldEvent) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: ShieldEvent) => callback(data);
    ipcRenderer.on('shield:event', handler);
    return () => ipcRenderer.removeListener('shield:event', handler);
  },

  onOpenUrlInTab: (callback: (url: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, url: string) => callback(url);
    ipcRenderer.on('tab:open-url', handler);
    return () => ipcRenderer.removeListener('tab:open-url', handler);
  },

  onWindowMaximizedChange: (callback: (maximized: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, maximized: boolean) => callback(maximized);
    ipcRenderer.on('window:maximized', handler);
    return () => ipcRenderer.removeListener('window:maximized', handler);
  },
};

contextBridge.exposeInMainWorld('vantaAPI', api);
