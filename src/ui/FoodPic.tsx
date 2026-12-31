import { useState } from 'react';
import { Image, View } from 'react-native';
import { imageOf } from '@/data/market';
import { pictureFor } from '@/domain/pictures';
import { FOOD_ICONS } from './foodIcons';

/** Imagen de un alimento: tu foto, la del producto o, si no hay (o no carga), una ilustración según el nombre. */
export function FoodPic({ food, size = 44 }: { food: { id?: string; n: string; img?: string }; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [ready, setReady] = useState<string | null>(null);
  const uri = imageOf(food);
  const radius = Math.round(size * 0.24);
  const icon = <Image source={FOOD_ICONS[pictureFor(food.n)]} accessible={false} accessibilityIgnoresInvertColors style={{ width: size * 0.74, height: size * 0.74 }} resizeMode="contain" />;
  const box = { width: size, height: size, borderRadius: radius, alignItems: 'center', justifyContent: 'center' } as const;
  if (uri && failed !== uri) {
    // En chico la foto llena el cuadro; en grande, el producto se muestra entero.
    const product = size > 60 && uri.includes('openfoodfacts');
    return (
      <View style={{ ...box, overflow: 'hidden', backgroundColor: product && ready === uri ? '#fff' : '#262626' }}>
        {ready === uri ? null : icon}
        <Image source={{ uri }} onLoad={() => setReady(uri)} onError={() => setFailed(uri)} accessible={false} accessibilityIgnoresInvertColors style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode={product ? 'contain' : 'cover'} />
      </View>
    );
  }
  return <View style={{ ...box, backgroundColor: '#262626' }}>{icon}</View>;
}
