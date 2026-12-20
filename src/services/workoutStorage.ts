import { readRecords } from './diaryStorage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlannedExercise } from '../types/exercise';

export type WorkoutRecord = {
  id: string;
  startedAt: number;
  finishedAt: number;
  exercises: (Omit<PlannedExercise, 'nextRestSeconds'> & { nextRestSeconds?: number })[];
};

const prefixFor = (email: string) => `@fittrack/account/${encodeURIComponent(email)}/workout/`;

function inRange(value: unknown, min: number, max: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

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
        typeof entry.category === 'string' && inRange(entry.sets, 1, 100) &&
        inRange(entry.reps, 1, 100) && inRange(entry.restSeconds, 0, 600) &&
        (entry.nextRestSeconds === undefined || inRange(entry.nextRestSeconds, 0, 600));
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

export function loadWorkouts(email: string) {
  return readRecords(prefixFor(email), isRecord);
}
