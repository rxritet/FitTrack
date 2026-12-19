import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlannedExercise } from '../types/exercise';

export type WorkoutRecord = {
  id: string;
  startedAt: number;
  finishedAt: number;
  exercises: (Omit<PlannedExercise, 'nextRestSeconds'> & { nextRestSeconds?: number })[];
};

const prefixFor = (email: string) => `@fittrack/account/${encodeURIComponent(email)}/workout/`;

function isRecord(value: unknown): value is WorkoutRecord {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && item.id.length > 0 &&
    typeof item.startedAt === 'number' && Number.isFinite(item.startedAt) &&
    typeof item.finishedAt === 'number' && Number.isFinite(item.finishedAt) &&
    item.finishedAt >= item.startedAt && Array.isArray(item.exercises) &&
    item.exercises.length > 0 && item.exercises.every((exercise: unknown) => {
      if (typeof exercise !== 'object' || exercise === null) return false;
      const entry = exercise as Record<string, unknown>;
      return typeof entry.id === 'number' && typeof entry.name === 'string' &&
        typeof entry.category === 'string' && typeof entry.sets === 'number' &&
        typeof entry.reps === 'number' && typeof entry.restSeconds === 'number' &&
        (entry.nextRestSeconds === undefined || (typeof entry.nextRestSeconds === 'number' && Number.isInteger(entry.nextRestSeconds) && entry.nextRestSeconds >= 0 && entry.nextRestSeconds <= 600));
    });
}

export async function saveWorkout(email: string, record: WorkoutRecord): Promise<void> {
  if (!isRecord(record)) throw new Error('Некорректная запись тренировки');
  const key = prefixFor(email) + record.id;
  const existing = await AsyncStorage.getItem(key);
  if (existing !== null) {
    const parsed: unknown = JSON.parse(existing);
    if (!isRecord(parsed) || parsed.id !== record.id) throw new Error('Не удалось проверить сохранённую тренировку');
    return;
  }
  await AsyncStorage.setItem(key, JSON.stringify(record));
}

export async function loadWorkouts(email: string): Promise<WorkoutRecord[]> {
  const prefix = prefixFor(email);
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix));
  const values = await AsyncStorage.multiGet(keys);
  return values.map(([key, value]) => {
    if (value === null) throw new Error('Не удалось прочитать тренировку');
    const record: unknown = JSON.parse(value);
    if (!isRecord(record) || prefix + record.id !== key) throw new Error('Не удалось прочитать тренировку');
    return record;
  }).sort((a, b) => b.finishedAt - a.finishedAt);
}
