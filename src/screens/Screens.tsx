import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { RootStackParams, TabParams } from '../navigation/AppNavigator';
import { categories, exerciseName } from '../services/exercises';
import { loadExercises } from '../store/exercisesSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { addExercise, changeValue, removeExercise, startWorkout, completeSet, pauseRest, resumeRest, endRest, finishWorkout } from '../store/workoutSlice';
import { loadWorkouts, saveWorkout, type WorkoutRecord } from '../services/workoutStorage';
import { loadRuns, type RunRecord } from '../services/runStorage';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../services/authContext';

function Header({ title }: { title: string }) {
  return <View style={styles.header}><View><Text style={styles.eyebrow}>FITTRACK</Text><Text style={styles.title}>{title}</Text></View><View style={styles.headerMark}><Ionicons name="fitness-outline" size={23} color="#b7f28d" /></View></View>;
}

function Action({ label, onPress, disabled = false, primary = false, accessibilityLabel }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean; accessibilityLabel?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, primary && styles.buttonPrimary, disabled && styles.disabled, pressed && styles.pressed]}><Text style={[styles.buttonText, primary && styles.buttonTextPrimary]}>{label}</Text></Pressable>;
}



export function ExercisesScreen() {
  const dispatch = useAppDispatch();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { items, status, error, offset, requestedOffset, category, requestedCategory, hasNext } = useAppSelector((state) => state.exercises);
  const selected = useAppSelector((state) => state.workout.exercises);
  useEffect(() => { if (status === 'idle') void dispatch(loadExercises({ offset: 0, category: null })); }, [dispatch, status]);
  const loading = status === 'loading';
  const retryRequest = () => { void dispatch(loadExercises({ offset: requestedOffset, category: requestedCategory })); };
  const visibleItems = requestedCategory === category ? items : [];

  return (
    <View style={styles.page}>
      <Header title="Упражнения" />
      <View style={styles.filters}><ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {categories.map((entry) => <Pressable key={String(entry.id)} accessibilityRole="button" accessibilityState={{ selected: requestedCategory === entry.id }} onPress={() => { void dispatch(loadExercises({ offset: 0, category: entry.id })); }} style={[styles.filter, requestedCategory === entry.id && styles.filterSelected]}><Text style={[styles.filterText, requestedCategory === entry.id && styles.filterTextSelected]}>{entry.name}</Text></Pressable>)}
      </ScrollView></View>
      {loading && visibleItems.length === 0 ? <ActivityIndicator color="#9ce5b0" /> : (
        <FlatList
          data={visibleItems}
          contentContainerStyle={styles.listContent}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={retryRequest} tintColor="#9ce5b0" />}
          ListEmptyComponent={<Text style={styles.description}>{error ?? 'Упражнения не найдены.'}</Text>}
          renderItem={({ item }) => {
            const added = selected.some((entry) => entry.id === item.id);
            return <View style={styles.card}><View style={styles.exerciseTop}><View style={styles.iconBox}><Ionicons name="barbell-outline" size={24} color="#b7f28d" /></View><View style={styles.exerciseTitle}><Text style={styles.categoryLabel}>{category === null ? item.category : categories.find((entry) => entry.id === category)?.name ?? item.category}</Text><Text style={styles.cardTitle}>{item.name}</Text></View></View><View style={styles.cardActions}><Action label="Описание" onPress={() => navigation.navigate('ExerciseDetail', item)} /><Action label={added ? 'Добавлено ✓' : '+ Добавить'} primary={!added} disabled={added} onPress={() => dispatch(addExercise(item))} /></View></View>;
          }}
          ListFooterComponent={<View>
            {error && <View><Text style={styles.description}>{visibleItems.length ? error : ''}</Text><Action label="Повторить" onPress={retryRequest} /></View>}
            {requestedCategory === category && <View style={styles.row}>
              <Action label="Назад" disabled={offset === 0 || loading} onPress={() => { void dispatch(loadExercises({ offset: Math.max(0, offset - 20), category })); }} />
              <Text style={styles.description}>Страница {Math.floor(offset / 20) + 1}</Text>
              <Action label="Далее" disabled={!hasNext || loading} onPress={() => { void dispatch(loadExercises({ offset: offset + 20, category })); }} />
            </View>}
          </View>}
        />
      )}
    </View>
  );
}

const settings = [
  ['sets', 'Подходы'], ['reps', 'Повторения'],
  ['restSeconds', 'Между подходами, с'],
  ['nextRestSeconds', 'До следующего упражнения, с'],
] as const;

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
        contentContainerStyle={styles.listContent}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.description}>Добавьте упражнения из справочника, чтобы составить тренировку.</Text>}
        ListHeaderComponent={<View><Pressable accessibilityRole="button" onPress={() => navigation.navigate('Run')} style={styles.runCard}><View style={styles.runIcon}><Ionicons name="navigate-outline" size={23} color="#17261a" /></View><View style={styles.runContent}><Text style={styles.runTitle}>Пробежка</Text><Text style={styles.runCaption}>Время и дистанция с GPS</Text></View><Ionicons name="arrow-forward" size={22} color="#17261a" /></Pressable><View style={styles.sectionRow}><View><Text style={styles.sectionTitle}>Моя тренировка</Text><Text style={styles.description}>{exercises.length} упр. в плане</Text></View><Ionicons name="barbell-outline" size={23} color="#b7f28d" /></View><Action label={active ? 'Продолжить тренировку' : 'Начать тренировку'} primary disabled={!active && exercises.length === 0} onPress={() => {
          const id = active?.id ?? String(Date.now());
          if (!active) dispatch(startWorkout({ id, startedAt: Number(id) }));
          navigation.navigate('Timer', { mode: 'workout', sessionId: id });
        }} /></View>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.exerciseTop}><View style={styles.iconBox}><Ionicons name="barbell-outline" size={22} color="#b7f28d" /></View><Text style={[styles.cardTitle, styles.exerciseTitle]}>{item.name}</Text></View>
            {settings.map(([field, label]) => (
              <View style={styles.row} key={field}>
                <Text style={[styles.description, { flex: 1 }]}>{label}</Text>
                <View style={styles.row}>
                  <Action label="−" accessibilityLabel={`Уменьшить ${label.toLowerCase()} для ${item.name}`} onPress={() => dispatch(changeValue({ id: item.id, field, delta: -1 }))} />
                  <Text style={styles.value}>{item[field]}</Text>
                  <Action label="+" accessibilityLabel={`Увеличить ${label.toLowerCase()} для ${item.name}`} onPress={() => dispatch(changeValue({ id: item.id, field, delta: 1 }))} />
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

function useDiary() {
  const { email } = useAuth();
  const [records, setRecords] = useState<({ kind: 'workout'; value: WorkoutRecord } | { kind: 'run'; value: RunRecord })[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState({ workouts: false, runs: false });
  const [skipped, setSkipped] = useState(0);
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let current = true;
    setLoading(true);
    void Promise.allSettled([loadWorkouts(email), loadRuns(email)]).then(([workouts, runs]) => {
      if (!current) return;
      const workoutData = workouts.status === 'fulfilled' ? workouts.value : null;
      const runData = runs.status === 'fulfilled' ? runs.value : null;
      setFailed({ workouts: !workoutData, runs: !runData });
      setSkipped((workoutData?.skipped ?? 0) + (runData?.skipped ?? 0));
      setRecords([
        ...(workoutData?.records ?? []).map((value) => ({ kind: 'workout' as const, value })),
        ...(runData?.records ?? []).map((value) => ({ kind: 'run' as const, value })),
      ].sort((a, b) => b.value.finishedAt - a.value.finishedAt));
      setLoading(false);
    });
    return () => { current = false; };
  }, [revision, email]));
  return { records, skipped, loading, failed, setRevision };
}

function DiaryReadError({ failed, onRetry }: {
  failed: { workouts: boolean; runs: boolean };
  onRetry: () => void;
}) {
  if (!failed.workouts && !failed.runs) return null;
  const message = failed.workouts && failed.runs ? 'Не удалось загрузить дневник.'
    : failed.workouts ? 'Не удалось загрузить силовые тренировки.' : 'Не удалось загрузить пробежки.';
  return <View>
    <Text accessibilityRole="alert" style={styles.description}>{message}</Text>
    <Action label="Повторить" onPress={onRetry} />
  </View>;
}

function DiaryWarning({ skipped }: { skipped: number }) {
  if (!skipped) return null;
  return <Text accessibilityRole="alert" style={styles.description}>
    Не удалось прочитать часть записей ({skipped}). В статистике учтены только доступные записи.
  </Text>;
}

export function ProfileScreen() {
  const { email, signOut } = useAuth();
  const { records, skipped, loading, failed, setRevision } = useDiary();
  const runs = records.filter(record => record.kind === 'run');
  const kilometers = runs.reduce((sum, run) => sum + run.value.distanceMeters, 0) / 1000;
  const stats = [
    ['Силовые тренировки', failed.workouts ? '—' : records.length - runs.length],
    ['Пробежки', failed.runs ? '—' : runs.length],
    ['Дистанция', failed.runs ? '—' : kilometers.toFixed(2).replace('.', ',') + ' км'],
  ] as const;
  return <View style={styles.page}>
    <Header title="Профиль" />
    <ScrollView contentContainerStyle={styles.listContent}>
      <View style={[styles.card, { alignItems: 'center', gap: 8 }]}>
        <Ionicons name="person-circle" size={80} color="#b7f28d" />
        <Text selectable style={styles.cardTitle}>{email}</Text>
        <Text style={styles.description}>Данные хранятся на этом устройстве</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>За всё время</Text>
        {!loading && <>
          <DiaryReadError failed={failed} onRetry={() => setRevision(v => v + 1)} />
          <DiaryWarning skipped={skipped} />
        </>}
        {loading ? <ActivityIndicator color="#b7f28d" /> : stats.map(([label, value]) => (
          <View key={label} style={[styles.row, { marginTop: 16 }]}>
            <Text style={[styles.description, { flex: 1 }]}>{label}</Text>
            <Text style={styles.cardTitle}>{value}</Text>
          </View>
        ))}
      </View>
      <Action label="Выйти из аккаунта" onPress={() => Alert.alert('Выйти из аккаунта?', 'Текущий план и незавершённая тренировка будут сброшены.', [
        { text: 'Отмена', style: 'cancel' },
        { text: 'Выйти', style: 'destructive', onPress: () => { void signOut().catch(() => Alert.alert('Ошибка', 'Не удалось выйти из аккаунта.')); } },
      ])} />
    </ScrollView>
  </View>;
}

export function DiaryScreen({ navigation }: BottomTabScreenProps<TabParams, 'Diary'>) {
  const { records, skipped, loading, failed, setRevision } = useDiary();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return <View style={styles.page}>
    <Header title="Дневник" />
    {loading ? <ActivityIndicator color="#9ce5b0" /> :
      <FlatList data={records} contentContainerStyle={styles.listContent} keyExtractor={(item) => item.kind + item.value.id}
        ListHeaderComponent={<>
          <DiaryReadError failed={failed} onRetry={() => setRevision(value => value + 1)} />
          <DiaryWarning skipped={skipped} />
        </>}
        ListEmptyComponent={skipped || failed.workouts || failed.runs ? undefined : (
          <View style={styles.card}>
            <View style={styles.recordIcon}>
              <Ionicons name="journal-outline" size={22} color="#b7f28d" />
            </View>
            <Text accessibilityRole="header" style={styles.cardTitle}>Пока нет записей</Text>
            <Text style={styles.description}>Сохраните результат тренировки или пробежки, чтобы он появился здесь.</Text>
            <Action label="Перейти к тренировке" primary onPress={() => navigation.navigate('Workout')} />
          </View>
        )}
        renderItem={({ item }) => <View style={styles.card}>
          <View style={styles.recordIcon}><Ionicons name={item.kind === 'run' ? 'navigate-outline' : 'barbell-outline'} size={22} color="#b7f28d" /></View>
          <Text style={styles.cardTitle}>{item.kind === 'run' ? 'Пробежка' : 'Силовая тренировка'}</Text>
          <Text style={styles.description}>{new Date(item.value.finishedAt).toLocaleString()} · {Math.max(1, Math.ceil((item.kind === 'run' ? item.value.durationMs : item.value.finishedAt - item.value.startedAt) / 60000))} мин</Text>
          {item.kind === 'run' ? <Text style={styles.description}>{(item.value.distanceMeters / 1000).toFixed(2)} км</Text> : <>
            <Action label={selectedId === item.value.id ? 'Скрыть детали' : 'Показать детали'} onPress={() => setSelectedId(selectedId === item.value.id ? null : item.value.id)} />
            {selectedId === item.value.id && item.value.exercises.map((exercise) => <Text key={exercise.id} style={styles.description}>{exerciseName(exercise.id, exercise.name)} · {exercise.sets} × {exercise.reps}</Text>)}
          </>}
        </View>} />}
  </View>;
}

export function TimerScreen({ route, navigation }: NativeStackScreenProps<RootStackParams, 'Timer'>) {
  const { email } = useAuth();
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

  usePreventRemove(saving, ({ data }) => {
    if (!savingRef.current) navigation.dispatch(data.action);
  });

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
  const discard = () => {
    if (savingRef.current) return;
    Alert.alert('Выйти без сохранения?', 'Результат тренировки будет потерян. План останется.', [
      { text: 'Остаться', style: 'cancel' },
      { text: 'Выйти', style: 'destructive', onPress: () => {
        if (savingRef.current) return;
        dispatch(finishWorkout(active.id));
        if (navigation.isFocused()) navigation.goBack();
      } },
    ]);
  };
  if (!exercise) return <View style={styles.page}><Header title="Готово" /><Text style={styles.description}>Все подходы выполнены. Сохраните тренировку в дневник.</Text>{saveError && <Text style={styles.description}>Не удалось сохранить тренировку. Попробуйте ещё раз.</Text>}<Action label={saving ? 'Сохранение…' : 'Сохранить в дневник'} disabled={saving} onPress={() => {
    if (savingRef.current || active.finishedAt === null) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    saveWorkout(email, { id: active.id, startedAt: active.startedAt, finishedAt: active.finishedAt, exercises: active.exercises })
      .then(() => {
        dispatch(finishWorkout(active.id));
        savingRef.current = false;
        if (navigation.isFocused()) navigation.goBack();
      })
      .catch(() => setSaveError(true))
      .finally(() => { savingRef.current = false; setSaving(false); });
  }} />
    <Action label="Выйти без сохранения" disabled={saving} onPress={discard} />
  </View>;

  return (
    <View style={styles.page}>
      <Header title="Тренировка" />
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{exercise.name}</Text>
        <Text style={styles.description}>Упражнение {active.exerciseIndex + 1} из {active.exercises.length}</Text>
        <Text style={styles.description}>Выполнено подходов {active.completedSets} из {exercise.sets} · {exercise.reps} повторений</Text>
        {resting ? <>
          <Text style={styles.timerLabel}>{active.completedSets === 0 ? 'ДО СЛЕДУЮЩЕГО УПРАЖНЕНИЯ' : 'ОТДЫХ МЕЖДУ ПОДХОДАМИ'}</Text><Text style={styles.timerValue}>{Math.floor(Math.ceil(remaining / 1000) / 60)}:{String(Math.ceil(remaining / 1000) % 60).padStart(2, '0')}</Text>
          <View style={styles.progress}><Animated.View style={[styles.progressFill, { transform: [{ scaleX: scale }] }]} /></View>
          <Action label={active.pausedRemaining !== null ? 'Продолжить отдых' : 'Пауза'} onPress={() => { const time = Date.now(); setNow(time); dispatch(active.pausedRemaining !== null ? resumeRest(time) : pauseRest(time)); }} />
          <Action label="Пропустить отдых" onPress={() => dispatch(endRest())} />
        </> : <Action primary label="Подход выполнен" onPress={() => { const time = Date.now(); setNow(time); dispatch(completeSet(time)); }} />}
      </View>
      <Action label="Отменить тренировку" onPress={discard} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101713', paddingHorizontal: 22, paddingTop: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  headerMark: { width: 46, height: 46, borderRadius: 16, backgroundColor: '#213227', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#344a3b' },
  eyebrow: { color: '#a7de8a', fontSize: 11, fontWeight: '800', letterSpacing: 2.3 },
  title: { color: '#f3f7f4', fontSize: 32, fontWeight: '800', marginTop: 8, letterSpacing: -0.7 },
  listContent: { paddingBottom: 30 },
  card: { backgroundColor: '#1b2720', borderRadius: 22, padding: 18, marginBottom: 12, borderColor: '#2a3b30', borderWidth: 1 },
  cardTitle: { color: '#f3f7f4', fontSize: 17, lineHeight: 23, fontWeight: '700', marginBottom: 4 },
  description: { color: '#a9b9ad', fontSize: 14, lineHeight: 22 },
  button: { backgroundColor: '#2b3d30', paddingHorizontal: 15, paddingVertical: 11, borderRadius: 12, marginVertical: 8, alignSelf: 'flex-start', minHeight: 42, justifyContent: 'center' },
  buttonPrimary: { backgroundColor: '#b7f28d' },
  buttonTextPrimary: { color: '#16251a' },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
  buttonText: { color: '#d2e8d6', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  value: { color: '#f3f7f4', minWidth: 32, textAlign: 'center' },
  progress: { height: 6, backgroundColor: '#344238', borderRadius: 3, overflow: 'hidden', marginTop: 10 },
  progressFill: { height: 6, backgroundColor: '#9ce5b0' },
  filters: { height: 50, marginBottom: 14 },
  filter: { backgroundColor: '#1c2820', paddingHorizontal: 17, paddingVertical: 10, borderRadius: 20, marginRight: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#2b3c30' },
  filterSelected: { backgroundColor: '#b7f28d', borderColor: '#b7f28d' },
  filterText: { color: '#afbeb2', fontWeight: '600', fontSize: 13 },
  filterTextSelected: { color: '#17251a', fontWeight: '700' },
  exerciseTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  exerciseTitle: { flex: 1 },
  iconBox: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#304437' },
  categoryLabel: { color: '#a7de8a', fontSize: 12, fontWeight: '700', marginBottom: 5 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
  runCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#b7f28d', borderRadius: 22, padding: 19, marginBottom: 25 },
  runIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#d2f9b4' },
  runContent: { flex: 1 },
  runTitle: { color: '#15271a', fontSize: 19, fontWeight: '800' },
  runCaption: { color: '#36563c', fontSize: 13, marginTop: 4 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: '#f3f7f4', fontSize: 21, fontWeight: '700', marginBottom: 4 },
  recordIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#304437', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  timerLabel: { color: '#a7de8a', fontWeight: '700', letterSpacing: 1.4, marginTop: 22 },
  timerValue: { color: '#f3f7f4', fontSize: 48, fontWeight: '800', marginVertical: 8 },
});
