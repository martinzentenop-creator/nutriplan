import { useState } from 'react';
import { View } from 'react-native';
import { SERVER_PAUSED_TEXT } from '@/data/ai';
import { useStore } from '@/data/store';
import { supabase } from '@/data/supabase';
import { Body, Btn, ErrorText, Field, Label, LinkBtn } from '@/ui/kit';

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Falta confirmar tu cuenta: abre el enlace que te enviamos por correo.',
  user_already_exists: 'Ya existe una cuenta con ese correo. Toca «Iniciar sesión».',
  weak_password: 'Contraseña muy débil: usa al menos 6 caracteres.',
  email_address_invalid: 'Ese correo no es válido.',
  validation_failed: 'Revisa el correo y la contraseña.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera una hora e inténtalo de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
};
const authMessage = (e: { code?: string; name?: string; message?: string }) => /restricted/.test(e.message ?? '') ? SERVER_PAUSED_TEXT :
  (e.code && AUTH_ERRORS[e.code]) || (e.name === 'AuthRetryableFetchError' ? 'Sin conexión. Revisa tu internet e inténtalo de nuevo.' : 'No pudimos completar la operación. Inténtalo de nuevo.');

/** Correo y contraseña. Se usa en Perfil y al empezar, para quien ya tiene cuenta. */
export function AccountForm({ canCreate = false }: { canCreate?: boolean }) {
  const { syncNow } = useStore();
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [err, setErr] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null);

  const auth = async (mode: 'in' | 'up') => {
    if (!supabase) return;
    setErr(null); setInfo(null);
    if (!email.trim() || !pass) return setErr('Escribe tu correo y una contraseña.');
    const { data, error } = mode === 'in' ? await supabase.auth.signInWithPassword({ email: email.trim(), password: pass }) : await supabase.auth.signUp({ email: email.trim(), password: pass });
    if (error) return setErr(authMessage(error));
    if (mode === 'up' && !data.session) setInfo('Te enviamos un correo. Abre el enlace para confirmar tu cuenta (si la página da error, no importa) y vuelve aquí a iniciar sesión.');
    else syncNow();
  };

  return (
    <>
      <Label>Correo</Label><Field accessibilityLabel="Correo" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
      <Label>Contraseña</Label><Field accessibilityLabel="Contraseña" value={pass} onChangeText={setPass} secureTextEntry autoComplete="password" onSubmitEditing={() => auth('in')} />
      <ErrorText>{err}</ErrorText>{info ? <Body>{info}</Body> : null}
      <Btn title="Iniciar sesión" onPress={() => auth('in')} />
      {canCreate ? <View style={{ alignItems: 'center', marginTop: 6 }}><LinkBtn title="Crear cuenta" onPress={() => auth('up')} /></View> : null}
    </>
  );
}
