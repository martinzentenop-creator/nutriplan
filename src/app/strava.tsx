import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { stravaActions } from '@/data/strava';
import { takeStravaResult } from '@/ui/web';

/** Destino al que Strava devuelve a la app tras autorizar. En web, además, aquí se completa la conexión. */
export default function StravaReturn() {
  const [result] = useState(takeStravaResult);
  useEffect(() => { if (result) stravaActions.finish(result); }, [result]);
  return <Redirect href={result ? '/profile' : '/'} />;
}
