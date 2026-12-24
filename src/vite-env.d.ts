/// <reference types="vite/client" />
import type { VantaElectronAPI } from './core/types';

declare global {
  interface Window {
    vantaAPI?: VantaElectronAPI;
  }

  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          partition?: string;
          allowpopups?: boolean | string;
          webpreferences?: string;
          useragent?: string;
        },
        HTMLElement
      >;
    }
  }
}

export {};
