import { prepareZXingModule } from 'barcode-detector/ponyfill';
import type { InstallHint } from './web';

const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');

/** iPhone/iPad en el navegador (no instalada): ahí conviene agregarla a la pantalla de inicio antes de empezar. */
export const installHint = (): InstallHint => {
  if (typeof navigator === 'undefined') return null;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = (navigator as { standalone?: boolean }).standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  return ios && !installed ? 'ios' : null;
};

let prepared = false;
/** El lector de códigos se descarga de la propia app y no de un sitio externo. */
export const prepareBarcodeReader = (): void => {
  if (prepared) return;
  prepared = true;
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `${base}/zxing_reader.wasm` : prefix + path) } });
};

export const webReturnUrl = (): string | null => `${window.location.origin}${base}/strava`;
export const goTo = (url: string): void => { window.location.assign(url); };
export const takeStravaResult = (): string | null => new URLSearchParams(window.location.search).get('strava');
