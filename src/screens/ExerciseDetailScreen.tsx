import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParams } from '../navigation/AppNavigator';
import { useAppDispatch, useAppSelector } from '../store/store';
import { addExercise } from '../store/workoutSlice';
import { fetchExerciseDetail, localDescription, type ExerciseDetail } from '../services/exercises';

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
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetchExerciseDetail(exercise.id, controller.signal).then((value) => { if (current) setDetail(value); })
      .catch(() => { if (current) setError(true); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; controller.abort(); };
  }, [exercise.id, retry]);

  const fallback = error && localDescription(exercise.id);
  return <ScrollView style={styles.page} contentContainerStyle={styles.content}>
    <View style={styles.iconBox}><Ionicons name="barbell-outline" color="#b7f28d" size={30} /></View>
    <Text accessibilityRole="header" style={styles.title}>{exercise.name}</Text>
    <Text style={styles.category}>{exercise.category}</Text>
    <Pressable accessibilityRole="button" disabled={added} style={[styles.button, added && styles.disabled]} onPress={() => dispatch(addExercise(exercise))}>
      <Text style={styles.buttonText}>{added ? 'Добавлено в тренировку' : 'Добавить в тренировку'}</Text>
    </Pressable>
    <Text accessibilityRole="header" style={styles.heading}>Описание</Text>
    {loading ? <ActivityIndicator accessible accessibilityRole="progressbar" accessibilityLabel="Загрузка описания упражнения" color="#9ce5b0" /> : error ?
      <>{fallback && <Text style={styles.body}>{fallback}</Text>}
        <Text accessibilityRole="alert" style={styles.body}>Не удалось загрузить полное описание.</Text><Pressable accessibilityRole="button" style={styles.button} onPress={() => setRetry((value) => value + 1)}><Text style={styles.buttonText}>Повторить</Text></Pressable></> :
      <><Text style={styles.body}>{detail?.description || 'Описание для этого упражнения отсутствует.'}</Text>
      {detail && (detail.author || detail.license) ? <Text style={styles.credit}>Источник: Wger · {[detail.author, detail.license].filter(Boolean).join(' · ')}</Text> : null}</>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101713' },
  content: { padding: 24, paddingBottom: 40 },
  title: { color: '#f3f7f4', fontSize: 30, fontWeight: '800', letterSpacing: -0.6 },
  iconBox: { width: 60, height: 60, backgroundColor: '#263c2d', borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  category: { color: '#9ce5b0', marginTop: 8 },
  heading: { color: '#f3f7f4', fontSize: 20, fontWeight: '700', marginVertical: 20 },
  body: { color: '#c2cec5', fontSize: 16, lineHeight: 25 },
  credit: { color: '#829388', fontSize: 12, marginTop: 24 },
  button: { backgroundColor: '#b7f28d', borderRadius: 14, padding: 16, marginTop: 20, alignSelf: 'flex-start' },
  buttonText: { color: '#15271a', fontWeight: '800' },
  disabled: { opacity: 0.5 },
});
