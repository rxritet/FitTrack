import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParams } from '../navigation/AppNavigator';
import { loadExercises } from '../store/exercisesSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { addExercise, changeValue, removeExercise, startWorkout, completeSet, pauseRest, resumeRest, endRest, finishWorkout } from '../store/workoutSlice';
import { loadWorkouts, saveWorkout, type WorkoutRecord } from '../services/workoutStorage';
import { loadRuns, type RunRecord } from '../services/runStorage';

function Header({ title }: { title: string }) {
  return <View><Text style={styles.eyebrow}>FITTRACK</Text><Text style={styles.title}>{title}</Text></View>;
}

function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></Pressable>;
}

const categories = [
  { id: null, name: 'Все' }, { id: 10, name: 'Пресс' }, { id: 8, name: 'Руки' },
  { id: 12, name: 'Спина' }, { id: 14, name: 'Икры' }, { id: 15, name: 'Кардио' },
  { id: 11, name: 'Грудь' }, { id: 9, name: 'Ноги' }, { id: 13, name: 'Плечи' },
];

export function ExercisesScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { items, status, error, offset, requestedOffset, category, requestedCategory, hasNext } = useAppSelector((state) => state.exercises);
  const selected = useAppSelector((state) => state.workout.exercises);
  useEffect(() => { if (status === 'idle') void dispatch(loadExercises({ offset: 0, category: null })); }, [dispatch, status]);
  const loading = status === 'loading';
  const visibleItems = requestedCategory === category ? items : [];

  return (
    <View style={styles.page}>
      <Header title="Упражнения" />
      <View style={styles.filters}><ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {categories.map((entry) => <Pressable key={String(entry.id)} accessibilityRole="button" accessibilityState={{ selected: requestedCategory === entry.id }} onPress={() => { void dispatch(loadExercises({ offset: 0, category: entry.id })); }} style={[styles.filter, requestedCategory === entry.id && styles.filterSelected]}><Text style={styles.buttonText}>{entry.name}</Text></Pressable>)}
      </ScrollView></View>
      {loading && visibleItems.length === 0 ? <ActivityIndicator color="#9ce5b0" /> : (
        <FlatList
          data={visibleItems}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void dispatch(loadExercises({ offset, category })); }} tintColor="#9ce5b0" />}
          ListEmptyComponent={<Text style={styles.description}>{error ?? 'Упражнения не найдены.'}</Text>}
          renderItem={({ item }) => {
            const added = selected.some((entry) => entry.id === item.id);
            return <View style={styles.card}><Text style={styles.cardTitle}>{item.name}</Text><Text style={styles.description}>{category === null ? item.category : categories.find((entry) => entry.id === category)?.name ?? item.category}</Text><View style={styles.row}><Action label="Описание" onPress={() => navigation.navigate('ExerciseDetail', item)} /><Action label={added ? 'Добавлено' : 'Добавить'} disabled={added} onPress={() => dispatch(addExercise(item))} /></View></View>;
          }}
          ListFooterComponent={<View>
            {error && <View><Text style={styles.description}>{visibleItems.length ? error : ''}</Text><Action label="Повторить" onPress={() => { void dispatch(loadExercises({ offset: requestedOffset, category: requestedCategory })); }} /></View>}
            <View style={styles.row}>
              <Action label="Назад" disabled={offset === 0 || loading || requestedCategory !== category} onPress={() => { void dispatch(loadExercises({ offset: Math.max(0, offset - 20), category })); }} />
              <Text style={styles.description}>Страница {Math.floor(offset / 20) + 1}</Text>
              <Action label="Далее" disabled={!hasNext || loading || requestedCategory !== category} onPress={() => { void dispatch(loadExercises({ offset: offset + 20, category })); }} />
            </View>
          </View>}
        />
      )}
    </View>
  );
}

export function WorkoutScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const exercises = useAppSelector((state) => state.workout.exercises);
  const active = useAppSelector((state) => state.workout.active);
  return (
    <View style={styles.page}>
      <Header title="Тренировка" />
      <FlatList
        data={exercises}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.description}>Добавьте упражнения из справочника, чтобы составить тренировку.</Text>}
        ListHeaderComponent={<View><Action label="Начать пробежку" onPress={() => navigation.navigate('Run')} /><Action label={active ? 'Продолжить тренировку' : 'Начать тренировку'} disabled={!active && exercises.length === 0} onPress={() => {
          const id = active?.id ?? String(Date.now());
          if (!active) dispatch(startWorkout({ id, startedAt: Number(id) }));
          navigation.navigate('Timer', { mode: 'workout', sessionId: id });
        }} /></View>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.name}</Text>
            {(['sets', 'reps', 'restSeconds'] as const).map((field) => (
              <View style={styles.row} key={field}>
                <Text style={styles.description}>{field === 'sets' ? 'Подходы' : field === 'reps' ? 'Повторения' : 'Отдых, сек'}</Text>
                <View style={styles.row}>
                  <Action label="−" onPress={() => dispatch(changeValue({ id: item.id, field, delta: -1 }))} />
                  <Text style={styles.value}>{item[field]}</Text>
                  <Action label="+" onPress={() => dispatch(changeValue({ id: item.id, field, delta: 1 }))} />
                </View>
              </View>
            ))}
            <Action label="Удалить" onPress={() => dispatch(removeExercise(item.id))} />
          </View>
        )}
      />
    </View>
  );
}

export function DiaryScreen() {
  const [records, setRecords] = useState<({ kind: 'workout'; value: WorkoutRecord } | { kind: 'run'; value: RunRecord })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let current = true;
    setLoading(true);
    setError(false);
    Promise.all([loadWorkouts(), loadRuns()]).then(([workouts, runs]) => {
      if (current) setRecords([
        ...workouts.map((value) => ({ kind: 'workout' as const, value })),
        ...runs.map((value) => ({ kind: 'run' as const, value })),
      ].sort((a, b) => b.value.finishedAt - a.value.finishedAt));
    })
      .catch(() => { if (current) setError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [revision]));
  return <View style={styles.page}>
    <Header title="Дневник" />
    {loading ? <ActivityIndicator color="#9ce5b0" /> : error ? <View><Text style={styles.description}>Не удалось загрузить дневник.</Text><Action label="Повторить" onPress={() => setRevision((value) => value + 1)} /></View> :
      <FlatList data={records} keyExtractor={(item) => item.kind + item.value.id}
        ListEmptyComponent={<Text style={styles.description}>Завершённых тренировок и пробежек пока нет.</Text>}
        renderItem={({ item }) => <View style={styles.card}>
          <Text style={styles.cardTitle}>{item.kind === 'run' ? 'Пробежка' : 'Силовая тренировка'}</Text>
          <Text style={styles.description}>{new Date(item.value.finishedAt).toLocaleString()} · {Math.max(1, Math.ceil((item.kind === 'run' ? item.value.durationMs : item.value.finishedAt - item.value.startedAt) / 60000))} мин</Text>
          {item.kind === 'run' ? <Text style={styles.description}>{(item.value.distanceMeters / 1000).toFixed(2)} км</Text> : <>
            <Action label={selectedId === item.value.id ? 'Скрыть детали' : 'Показать детали'} onPress={() => setSelectedId(selectedId === item.value.id ? null : item.value.id)} />
            {selectedId === item.value.id && item.value.exercises.map((exercise) => <Text key={exercise.id} style={styles.description}>{exercise.name} · {exercise.sets} × {exercise.reps}</Text>)}
          </>}
        </View>} />}
  </View>;
}

export function TimerScreen({ route, navigation }: NativeStackScreenProps<RootStackParams, 'Timer'>) {
  const dispatch = useAppDispatch();
  const active = useAppSelector((state) => state.workout.active);
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef(false);
  const scale = useRef(new Animated.Value(0)).current;
  const matches = route.params.mode === 'workout' && active?.id === route.params.sessionId;
  const remaining = matches && active ? active.pausedRemaining ?? (active.restUntil === null ? 0 : Math.max(0, active.restUntil - now)) : 0;
  const resting = matches && active && (active.restUntil !== null || active.pausedRemaining !== null);

  useEffect(() => {
    if (!matches || !active?.restUntil) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (active.restUntil !== null && time >= active.restUntil) dispatch(endRest());
    }, 200);
    return () => clearInterval(timer);
  }, [active?.restUntil, dispatch, matches]);

  useEffect(() => {
    Animated.timing(scale, { toValue: resting && active?.restDuration ? Math.min(1, remaining / active.restDuration) : 0, duration: 200, useNativeDriver: true }).start();
  }, [active?.restDuration, remaining, resting, scale]);

  if (!matches || !active) return <View style={styles.page}><Header title="Тренировка" /><Text style={styles.description}>Активная тренировка не найдена.</Text></View>;
  const exercise = active.exercises[active.exerciseIndex];
  if (!exercise) return <View style={styles.page}><Header title="Готово" /><Text style={styles.description}>Все подходы выполнены. Сохраните тренировку в дневник.</Text>{saveError && <Text style={styles.description}>Не удалось сохранить тренировку. Попробуйте ещё раз.</Text>}<Action label={saving ? 'Сохранение…' : 'Сохранить в дневник'} disabled={saving} onPress={() => {
    if (savingRef.current || active.finishedAt === null) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    saveWorkout({ id: active.id, startedAt: active.startedAt, finishedAt: active.finishedAt, exercises: active.exercises })
      .then(() => { dispatch(finishWorkout()); navigation.goBack(); })
      .catch(() => setSaveError(true))
      .finally(() => { savingRef.current = false; setSaving(false); });
  }} /></View>;

  return (
    <View style={styles.page}>
      <Header title="Тренировка" />
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{exercise.name}</Text>
        <Text style={styles.description}>Упражнение {active.exerciseIndex + 1} из {active.exercises.length}</Text>
        <Text style={styles.description}>Выполнено подходов {active.completedSets} из {exercise.sets} · {exercise.reps} повторений</Text>
        {resting ? <>
          <Text style={styles.cardTitle}>Отдых {Math.ceil(remaining / 1000)} сек</Text>
          <View style={styles.progress}><Animated.View style={[styles.progressFill, { transform: [{ scaleX: scale }] }]} /></View>
          <Action label={active.pausedRemaining !== null ? 'Продолжить отдых' : 'Пауза'} onPress={() => { const time = Date.now(); setNow(time); dispatch(active.pausedRemaining !== null ? resumeRest(time) : pauseRest(time)); }} />
          <Action label="Пропустить отдых" onPress={() => dispatch(endRest())} />
        </> : <Action label="Подход выполнен" onPress={() => { const time = Date.now(); setNow(time); dispatch(completeSet(time)); }} />}
      </View>
      <Action label="Отменить тренировку" onPress={() => Alert.alert('Отменить тренировку?', 'Прогресс текущей тренировки будет удалён.', [{ text: 'Продолжить', style: 'cancel' }, { text: 'Отменить тренировку', style: 'destructive', onPress: () => { dispatch(finishWorkout()); navigation.goBack(); } }])} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101513', paddingHorizontal: 24, paddingTop: 48 },
  eyebrow: { color: '#9ce5b0', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  title: { color: '#f3f7f4', fontSize: 34, fontWeight: '700', marginTop: 12, marginBottom: 28 },
  card: { backgroundColor: '#1d2621', borderRadius: 20, padding: 20, marginBottom: 12 },
  cardTitle: { color: '#f3f7f4', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  description: { color: '#b4c1b8', fontSize: 15, lineHeight: 24 },
  button: { backgroundColor: '#304538', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, marginVertical: 8, alignSelf: 'flex-start' },
  disabled: { opacity: 0.4 },
  buttonText: { color: '#c9f4d5', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  value: { color: '#f3f7f4', minWidth: 32, textAlign: 'center' },
  progress: { height: 6, backgroundColor: '#344238', borderRadius: 3, overflow: 'hidden', marginTop: 10 },
  progressFill: { height: 6, backgroundColor: '#9ce5b0' },
  filters: { height: 52, marginBottom: 12 },
  filter: { backgroundColor: '#1d2621', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, marginRight: 8, alignSelf: 'flex-start' },
  filterSelected: { backgroundColor: '#476e53' },
});
