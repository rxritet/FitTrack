import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import type { RootStackParams } from '../navigation/AppNavigator';
import { distanceBetween, saveRun, type Coordinates, type RunRecord } from '../services/runStorage';

type Status = 'ready' | 'starting' | 'running' | 'paused' | 'finished';

export function RunScreen({ navigation }: NativeStackScreenProps<RootStackParams, 'Run'>) {
  const [status, setStatus] = useState<Status>('ready');
  const [error, setError] = useState('');
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [saving, setSaving] = useState(false);
  const startedAt = useRef(0);
  const runningSince = useRef<number | null>(null);
  const elapsed = useRef(0);
  const first = useRef<Coordinates | null>(null);
  const last = useRef<Coordinates | null>(null);
  const previous = useRef<Coordinates | null>(null);
  const distanceRef = useRef(0);
  const finished = useRef<RunRecord | null>(null);
  const saveLock = useRef(false);
  const leaving = useRef(false);
  const mounted = useRef(true);

  const pause = useCallback(() => {
    if (runningSince.current !== null) {
      elapsed.current += Date.now() - runningSince.current;
      runningSince.current = null;
      setDuration(elapsed.current);
    }
    previous.current = null;
    setStatus((current) => current === 'running' ? 'paused' : current);
  }, []);

  usePreventRemove(status !== 'ready', ({ data }) => {
    if (leaving.current) { navigation.dispatch(data.action); return; }
    Alert.alert('Выйти из пробежки?', 'Текущая запись не сохранится.', [
      { text: 'Продолжить', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: () => { leaving.current = true; navigation.dispatch(data.action); } },
    ]);
  });

  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener('change', (state) => { if (state !== 'active') pause(); });
    return () => { mounted.current = false; listener.remove(); };
  }, [pause]);

  useEffect(() => {
    if (status !== 'running') return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | undefined;
    const timer = setInterval(() => {
      if (runningSince.current !== null) setDuration(elapsed.current + Date.now() - runningSince.current);
    }, 500);
    Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 }, (location) => {
      if (cancelled || runningSince.current === null || (location.coords.accuracy !== null && location.coords.accuracy > 50)) return;
      const point = { latitude: location.coords.latitude, longitude: location.coords.longitude };
      if (!first.current) first.current = point;
      if (previous.current) {
        distanceRef.current += distanceBetween(previous.current, point);
        setDistance(distanceRef.current);
      }
      previous.current = point;
      last.current = point;
    }, () => {
      if (!cancelled) { setError('Не удалось получать координаты. Проверьте геолокацию и продолжите пробежку.'); pause(); }
    }).then((watcher) => {
      if (cancelled) watcher.remove();
      else subscription = watcher;
    }).catch(() => {
      if (!cancelled) { setError('Не удалось включить GPS. Проверьте настройки и попробуйте снова.'); pause(); }
    });
    return () => { cancelled = true; clearInterval(timer); subscription?.remove(); };
  }, [status, pause]);

  async function start() {
    setError('');
    setStatus('starting');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        setError('Для записи пробежки разрешите доступ к геолокации в настройках устройства.');
        setStatus('ready');
        return;
      }
      if (AppState.currentState !== 'active') {
        setStatus('ready');
        setError('Вернитесь в приложение и начните пробежку.');
        return;
      }
      startedAt.current = Date.now();
      runningSince.current = startedAt.current;
      setStatus('running');
    } catch {
      if (mounted.current) { setError('Не удалось запросить доступ к геолокации.'); setStatus('ready'); }
    }
  }

  function finish() {
    pause();
    if (!first.current || !last.current) {
      setError('Ожидаем координаты GPS. Продолжите запись и дождитесь сигнала.');
      return;
    }
    finished.current = { id: String(startedAt.current), startedAt: startedAt.current, finishedAt: Date.now(),
      durationMs: elapsed.current, distanceMeters: distanceRef.current, start: first.current, finish: last.current };
    setError('');
    setStatus('finished');
  }

  async function save() {
    if (!finished.current || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      await saveRun(finished.current);
      leaving.current = true;
      navigation.goBack();
    } catch {
      setError('Не удалось сохранить пробежку. Попробуйте ещё раз.');
    } finally {
      saveLock.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  const seconds = Math.floor(duration / 1000);
  return <View style={styles.page}>
    <Text style={styles.title}>Пробежка</Text>
    <Text style={styles.label}>Дистанция</Text>
    <Text style={styles.metric}>{(distance / 1000).toFixed(2)} км</Text>
    <Text style={styles.label}>Время</Text>
    <Text style={styles.metric}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Text>
    {status === 'running' && !first.current && <Text style={styles.label}>Ожидаем сигнал GPS…</Text>}
    {error !== '' && <Text style={styles.error}>{error}</Text>}
    {status === 'ready' && <Button title="Начать пробежку" onPress={() => { void start(); }} />}
    {status === 'starting' && <Text style={styles.label}>Запрашиваем доступ к геолокации…</Text>}
    {status === 'running' && <Button title="Пауза" onPress={pause} />}
    {status === 'paused' && <Button title="Продолжить" onPress={() => { setError(''); previous.current = null; runningSince.current = Date.now(); setStatus('running'); }} />}
    {(status === 'running' || status === 'paused') && <Button title="Завершить пробежку" onPress={finish} />}
    {status === 'finished' && <Button title={saving ? 'Сохранение…' : 'Сохранить в дневник'} disabled={saving} onPress={() => { void save(); }} />}
    <Text style={styles.note}>Запись приостанавливается, когда приложение свёрнуто.</Text>
  </View>;
}

function Button({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && { opacity: 0.5 }]}><Text style={styles.buttonText}>{title}</Text></Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101513', padding: 24 },
  title: { color: '#f3f7f4', fontSize: 32, fontWeight: '700', marginBottom: 30 },
  label: { color: '#b4c1b8', fontSize: 16, marginTop: 10 },
  metric: { color: '#f3f7f4', fontSize: 32, fontWeight: '700', marginVertical: 10 },
  error: { color: '#ffb4ab', marginVertical: 12 },
  button: { backgroundColor: '#304538', borderRadius: 12, padding: 14, marginTop: 12 },
  buttonText: { color: '#c9f4d5', fontWeight: '700', textAlign: 'center' },
  note: { color: '#b4c1b8', marginTop: 24, lineHeight: 21 },
});
