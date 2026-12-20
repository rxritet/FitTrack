import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import type { RootStackParams } from '../navigation/AppNavigator';
import { distanceBetween, saveRun, validCoordinates, type Coordinates, type RunRecord } from '../services/runStorage';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../services/authContext';

type Status = 'ready' | 'starting' | 'running' | 'paused' | 'finished';

export function RunScreen({ navigation }: NativeStackScreenProps<RootStackParams, 'Run'>) {
  const { email } = useAuth();
  const [status, setStatus] = useState<Status>('ready');
  const [error, setError] = useState('');
  const [distance, setDistance] = useState(0);
  const [duration, setDuration] = useState(0);
  const [saving, setSaving] = useState(false);
  const [hasFix, setHasFix] = useState(false);
  const startedAt = useRef(0);
  const runningSince = useRef<number | null>(null);
  const elapsed = useRef(0);
  const first = useRef<Coordinates | null>(null);
  const last = useRef<Coordinates | null>(null);
  const previous = useRef<Coordinates | null>(null);
  const lastFixTime = useRef(-Infinity);
  const distanceRef = useRef(0);
  const finished = useRef<RunRecord | null>(null);
  const startLock = useRef(false);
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
    if (saveLock.current) return;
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
      if (cancelled || runningSince.current === null) return;
      const accuracy = location.coords.accuracy;
      if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 50)) return;
      const point = { latitude: location.coords.latitude, longitude: location.coords.longitude };
      if (!validCoordinates(point) || !Number.isFinite(location.timestamp) || location.timestamp <= lastFixTime.current) return;
      lastFixTime.current = location.timestamp;
      if (!first.current) first.current = point;
      if (!previous.current) setHasFix(true);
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
    if (startLock.current) return;
    startLock.current = true;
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
    } finally {
      startLock.current = false;
    }
  }

  function finish() {
    pause();
    if (!first.current || !last.current) {
      setError('Ожидаем координаты GPS. Продолжите запись и дождитесь сигнала.');
      return;
    }
    const record: RunRecord = { id: String(startedAt.current), startedAt: startedAt.current, finishedAt: Date.now(),
      durationMs: elapsed.current, distanceMeters: distanceRef.current, start: first.current, finish: last.current };
    const confirm = () => {
      finished.current = record;
      setError('');
      setStatus('finished');
    };
    if (!hasFix) {
      Alert.alert('Нет сигнала GPS', 'Для последнего участка нет координат. Время учтено, дистанция и финиш — по последней доступной точке.', [
        { text: 'Остаться на паузе', style: 'cancel' },
        { text: 'Завершить', onPress: confirm },
      ]);
      return;
    }
    confirm();
  }

  async function save() {
    if (!finished.current || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      await saveRun(email, finished.current);
      leaving.current = true;
      if (mounted.current) navigation.goBack();
    } catch {
      setError('Не удалось сохранить пробежку. Попробуйте ещё раз.');
    } finally {
      saveLock.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  const seconds = Math.floor(duration / 1000);
  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <View style={styles.hero}><View style={styles.heroTop}><View style={styles.icon}><Ionicons name="navigate" size={24} color="#182a1b" /></View><Text style={styles.status}>{status === 'running' ? 'ИДЁТ ЗАПИСЬ' : status === 'paused' ? 'ПАУЗА' : status === 'finished' ? 'ЗАВЕРШЕНО' : 'GPS-ПРОБЕЖКА'}</Text></View>
      <Text style={styles.label}>Дистанция</Text>
      <Text style={styles.distance}>{(distance / 1000).toFixed(2)} <Text style={styles.unit}>км</Text></Text>
      <View style={styles.separator} />
      <Text style={styles.label}>Время</Text>
      <Text style={styles.metric}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</Text>
    </View>
    {status === 'running' && !hasFix && <Text style={styles.label}>Ожидаем сигнал GPS…</Text>}
    {error !== '' && <Text style={styles.error}>{error}</Text>}
    {status === 'ready' && <Button title="Начать пробежку" onPress={() => { void start(); }} />}
    {status === 'starting' && <Text style={styles.label}>Запрашиваем доступ к геолокации…</Text>}
    {status === 'running' && <Button title="Пауза" onPress={pause} />}
    {status === 'paused' && <Button title="Продолжить" onPress={() => { setError(''); setHasFix(false); previous.current = null; runningSince.current = Date.now(); setStatus('running'); }} />}
    {(status === 'running' || status === 'paused') && <Button title="Завершить пробежку" onPress={finish} />}
    {status === 'finished' && <Button title={saving ? 'Сохранение…' : 'Сохранить в дневник'} disabled={saving} onPress={() => { void save(); }} />}
    <View style={styles.noteRow}><Ionicons name="information-circle-outline" size={19} color="#9aada0" /><Text style={styles.note}>Запись приостанавливается, когда приложение свёрнуто.</Text></View>
  </ScrollView>;
}

function Button({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && { opacity: 0.5 }]}><Text style={styles.buttonText}>{title}</Text></Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101713' },
  content: { padding: 22, paddingBottom: 36 },
  hero: { backgroundColor: '#1b2920', borderWidth: 1, borderColor: '#304336', borderRadius: 26, padding: 24, marginBottom: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  icon: { width: 48, height: 48, backgroundColor: '#b7f28d', borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  status: { color: '#b7f28d', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  label: { color: '#a8bbae', fontSize: 14, marginTop: 10 },
  distance: { color: '#f3f7f4', fontSize: 52, fontWeight: '800', letterSpacing: -2, marginTop: 4 },
  unit: { fontSize: 21, color: '#a8bbae', fontWeight: '600', letterSpacing: 0 },
  separator: { height: 1, backgroundColor: '#35483a', marginTop: 22, marginBottom: 10 },
  metric: { color: '#f3f7f4', fontSize: 30, fontWeight: '700', marginTop: 6 },
  error: { color: '#ffb4ab', marginVertical: 12 },
  button: { backgroundColor: '#b7f28d', borderRadius: 15, padding: 16, marginTop: 10 },
  buttonText: { color: '#15271a', fontWeight: '800', textAlign: 'center' },
  noteRow: { flexDirection: 'row', gap: 9, marginTop: 24, alignItems: 'flex-start' },
  note: { color: '#9aada0', lineHeight: 21, flex: 1 },
});
