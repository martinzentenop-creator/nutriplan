/** Funciones que solo existen en la versión web; en Android/iOS nativo no hacen nada (ver web.web.ts). */
export type InstallHint = 'ios' | null;
export const installHint = (): InstallHint => null;
export const prepareBarcodeReader = (): void => {};
/** Dirección a la que debe volver Strava, o `null` si la app usa su propio enlace (nutriplan://). */
export const webReturnUrl = (): string | null => null;
export const goTo = (_url: string): void => {};
/** Resultado con el que Strava volvió a la página, si corresponde. */
export const takeStravaResult = (): string | null => null;
