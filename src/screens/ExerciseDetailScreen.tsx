import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParams } from '../navigation/AppNavigator';
import { useAppDispatch, useAppSelector } from '../store/store';
import { addExercise } from '../store/workoutSlice';
import { fetchExerciseDetail, type ExerciseDetail } from '../services/exercises';

export function ExerciseDetailScreen({ route }: NativeStackScreenProps<RootStackParams, 'ExerciseDetail'>) {
  const exercise = route.params;
  const dispatch = useAppDispatch();
  const added = useAppSelector((state) => state.workout.exercises.some((item) => item.id === exercise.id));
  const [detail, setDetail] = useState<ExerciseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(false);
    fetchExerciseDetail(exercise.id).then((value) => { if (current) setDetail(value); })
      .catch(() => { if (current) setError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [exercise.id, retry]);

  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <Text style={styles.title}>{exercise.name}</Text>
    <Text style={styles.category}>{exercise.category}</Text>
    <Pressable accessibilityRole="button" disabled={added} style={[styles.button, added && styles.disabled]} onPress={() => dispatch(addExercise(exercise))}>
      <Text style={styles.buttonText}>{added ? 'Добавлено в тренировку' : 'Добавить в тренировку'}</Text>
    </Pressable>
    <Text style={styles.heading}>Описание</Text>
    {loading ? <ActivityIndicator color="#9ce5b0" /> : error ?
      <><Text style={styles.body}>Не удалось загрузить описание.</Text><Pressable accessibilityRole="button" style={styles.button} onPress={() => setRetry((value) => value + 1)}><Text style={styles.buttonText}>Повторить</Text></Pressable></> :
      <><Text style={styles.body}>{detail?.description || 'Описание для этого упражнения отсутствует.'}</Text>
      {detail?.author ? <Text style={styles.credit}>Источник: Wger · {detail.author}{detail.license ? ` · ${detail.license}` : ''}</Text> : null}</>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101513' },
  content: { padding: 24, paddingBottom: 40 },
  title: { color: '#f3f7f4', fontSize: 28, fontWeight: '700' },
  category: { color: '#9ce5b0', marginTop: 8 },
  heading: { color: '#f3f7f4', fontSize: 20, fontWeight: '700', marginVertical: 20 },
  body: { color: '#c2cec5', fontSize: 16, lineHeight: 25 },
  credit: { color: '#829388', fontSize: 12, marginTop: 24 },
  button: { backgroundColor: '#304538', borderRadius: 12, padding: 14, marginTop: 20, alignSelf: 'flex-start' },
  buttonText: { color: '#c9f4d5', fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
