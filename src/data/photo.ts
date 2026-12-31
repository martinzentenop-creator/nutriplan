import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert, Platform } from 'react-native';
import { supabase } from './supabase';

export interface Photo { uri: string; base64: string }

/** Abre la cámara o la galería y devuelve la foto reducida (máx. 1024 px, JPEG) lista para enviar. `null` si cancelas. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<Photo | null> {
  // En web el navegador pide el permiso por su cuenta; esperar aquí haría que Safari bloquee la cámara.
  if (Platform.OS !== 'web') {
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('permission-denied');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const ctx = ImageManipulator.manipulate(res.assets[0].uri, { maxWidth: 1024, maxHeight: 1024 });
  const img = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!img.base64) throw new Error('no-base64');
  return { uri: img.uri, base64: img.base64 };
}

/** Pregunta de dónde sacar la foto. En el navegador no hace falta: el propio iPhone ofrece cámara o fototeca. */
export function choosePhotoSource(): Promise<'camera' | 'library' | null> {
  return new Promise((ok) => Alert.alert('Foto de tu comida', undefined, [
    { text: 'Tomar foto', onPress: () => ok('camera') },
    { text: 'Elegir de la galería', onPress: () => ok('library') },
    { text: 'Cancelar', style: 'cancel', onPress: () => ok(null) },
  ], { cancelable: true, onDismiss: () => ok(null) }));
}

const BUCKET = 'fotos';
const TEN_YEARS = 10 * 365 * 86_400;

/**
 * Guarda una versión pequeña de la foto en la carpeta privada de tu cuenta y devuelve su enlace.
 * Devuelve `null` si no se pudo: la comida se agrega igual, con una ilustración.
 */
export async function savePhoto(photo: Photo): Promise<string | null> {
  const upload = async (): Promise<string | null> => {
    if (!supabase) return null;
    const uid = (await supabase.auth.getSession()).data.session?.user.id;
    if (!uid) return null;
    const small = await (await ImageManipulator.manipulate(photo.uri, { maxWidth: 400, maxHeight: 400 }).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
    if (!small.base64) return null;
    const bytes = Uint8Array.from(atob(small.base64), (c) => c.charCodeAt(0));
    const path = `${uid}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
    const store = supabase.storage.from(BUCKET);
    const { error } = await store.upload(path, bytes.buffer, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) return null;
    return (await store.createSignedUrl(path, TEN_YEARS)).data?.signedUrl ?? null;
  };
  const limit = new Promise<null>((ok) => setTimeout(() => ok(null), 10_000));
  return Promise.race([upload().catch(() => null), limit]);
}
