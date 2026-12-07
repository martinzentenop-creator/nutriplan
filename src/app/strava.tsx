import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

// En web, Strava devuelve a esta ruta dentro de la ventana emergente: avisa a la ventana principal y se cierra.
WebBrowser.maybeCompleteAuthSession();

/** Destino al que Strava devuelve a la app tras autorizar; solo vuelve al inicio. */
export default function StravaReturn() {
  return <Redirect href="/" />;
}
