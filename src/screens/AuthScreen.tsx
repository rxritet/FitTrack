import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { login, register } from '../services/accountStorage';

export function AuthActions({ onLogin, onRegister, disabled }: { onLogin: () => void; onRegister: () => void; disabled: boolean }) {
  return <View>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onLogin} style={styles.primary}><Text style={styles.primaryText}>Войти</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onRegister} style={styles.secondary}><Text style={styles.secondaryText}>Зарегистрироваться</Text></Pressable>
  </View>;
}

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (email: string) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  async function submit(mode: 'login' | 'register') {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setError('');
    try { onAuthenticated(await (mode === 'login' ? login(email, password) : register(email, password))); }
    catch (err) { setError(err instanceof Error ? err.message : 'Не удалось обратиться к хранилищу'); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>FITTRACK</Text><Text style={styles.title}>Ваш дневник тренировок</Text>
      <Text style={styles.caption}>Войдите или создайте аккаунт на этом устройстве.</Text>
      <Text style={styles.label}>Почта</Text><TextInput accessibilityLabel="Почта" editable={!busy} value={email} onChangeText={(value) => { setEmail(value); setError(''); }} autoCapitalize="none" keyboardType="email-address" autoCorrect={false} placeholder="name@example.com" placeholderTextColor="#718378" style={styles.input} />
      <Text style={styles.label}>Пароль</Text><TextInput accessibilityLabel="Пароль" editable={!busy} value={password} onChangeText={(value) => { setPassword(value); setError(''); }} secureTextEntry placeholder="Пароль" placeholderTextColor="#718378" style={styles.input} />
      {error !== '' && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {busy && <ActivityIndicator color="#b7f28d" />}
      <AuthActions disabled={busy} onLogin={() => { void submit('login'); }} onRegister={() => { void submit('register'); }} />
      <Text style={styles.note}>Аккаунт хранится только на этом устройстве. Используйте отдельный тестовый пароль.</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101713' }, content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  eyebrow: { color: '#b7f28d', fontWeight: '800', letterSpacing: 2 }, title: { color: '#f3f7f4', fontSize: 32, fontWeight: '800', marginTop: 12 },
  caption: { color: '#a9b9ad', lineHeight: 22, marginTop: 10, marginBottom: 24 }, label: { color: '#d2e8d6', marginBottom: 8, marginTop: 14, fontWeight: '600' },
  input: { color: '#f3f7f4', backgroundColor: '#1b2720', borderColor: '#344a3b', borderWidth: 1, borderRadius: 14, padding: 15 },
  primary: { backgroundColor: '#b7f28d', borderRadius: 14, padding: 16, marginTop: 20 }, primaryText: { color: '#15271a', textAlign: 'center', fontWeight: '800' },
  secondary: { backgroundColor: '#2b3d30', borderRadius: 14, padding: 16, marginTop: 10 }, secondaryText: { color: '#d2e8d6', textAlign: 'center', fontWeight: '700' },
  error: { color: '#ffb4ab', marginTop: 12 }, note: { color: '#9aada0', lineHeight: 20, marginTop: 24 },
});
