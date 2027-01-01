import { Pressable, Text } from 'react-native';
import { pickPhoto, type Photo, type PhotoSource } from '@/data/photo';
import { Icon, type IconName } from '@/ui/icons';
import { useStyles } from '@/ui/kit';

export function Shortcut({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const { t } = useStyles();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ flex: 1, flexDirection: 'row', gap: 8, minHeight: 52, borderRadius: 14, backgroundColor: t.greenLight, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
      <Icon name={icon} color={t.greenDark} /><Text style={{ color: t.greenDark, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

/** Cámara abre la cámara directo. Con Fotos, Safari en iPhone siempre muestra antes su propio menú (Fototeca, Tomar foto, Seleccionar archivo): una app web no puede evitarlo. Van dentro de una fila. */
export function PhotoButtons({ onPhoto, onError, disabled }: { onPhoto: (p: Photo) => void; onError: (msg: string | null) => void; disabled?: boolean }) {
  const pick = async (from: PhotoSource) => {
    onError(null);
    try {
      const shot = await pickPhoto(from);
      if (shot) onPhoto(shot);
    } catch (e) {
      onError(e instanceof Error && e.message === 'permission-denied' ? 'Falta permiso para usar la cámara. Actívalo en los ajustes del teléfono.' : 'No pudimos abrir la foto. Intenta de nuevo.');
    }
  };
  return (
    <>
      <Shortcut icon="camera" label="Cámara" onPress={() => pick('camera')} disabled={disabled} />
      <Shortcut icon="image" label="Fotos" onPress={() => pick('library')} disabled={disabled} />
    </>
  );
}
