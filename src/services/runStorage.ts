import AsyncStorage from '@react-native-async-storage/async-storage';

export type Coordinates = { latitude: number; longitude: number };
export type RunRecord = { id: string; startedAt: number; finishedAt: number; durationMs: number; distanceMeters: number; start: Coordinates; finish: Coordinates };
const prefixFor = (email: string) => `@fittrack/account/${encodeURIComponent(email)}/run/`;

function validCoordinates(value: unknown): value is Coordinates {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return typeof item.latitude === 'number' && Number.isFinite(item.latitude) && Math.abs(item.latitude) <= 90 &&
    typeof item.longitude === 'number' && Number.isFinite(item.longitude) && Math.abs(item.longitude) <= 180;
}

function validRecord(value: unknown): value is RunRecord {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && item.id.length > 0 &&
    typeof item.startedAt === 'number' && Number.isFinite(item.startedAt) &&
    typeof item.finishedAt === 'number' && Number.isFinite(item.finishedAt) && item.finishedAt >= item.startedAt &&
    typeof item.durationMs === 'number' && Number.isFinite(item.durationMs) && item.durationMs >= 0 &&
    typeof item.distanceMeters === 'number' && Number.isFinite(item.distanceMeters) && item.distanceMeters >= 0 &&
    validCoordinates(item.start) && validCoordinates(item.finish);
}

export function distanceBetween(a: Coordinates, b: Coordinates): number {
  const radians = Math.PI / 180;
  const latitudeDelta = (b.latitude - a.latitude) * radians;
  const longitudeDelta = (b.longitude - a.longitude) * radians;
  const value = Math.sin(latitudeDelta / 2) ** 2 + Math.cos(a.latitude * radians) *
    Math.cos(b.latitude * radians) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(value)));
}

export async function saveRun(email: string, record: RunRecord): Promise<void> {
  if (!validRecord(record)) throw new Error('Некорректная пробежка');
  const key = prefixFor(email) + record.id;
  const existing = await AsyncStorage.getItem(key);
  if (existing !== null) {
    const parsed: unknown = JSON.parse(existing);
    if (!validRecord(parsed) || parsed.id !== record.id) throw new Error('Некорректная запись');
    return;
  }
  await AsyncStorage.setItem(key, JSON.stringify(record));
}

export async function loadRuns(email: string): Promise<RunRecord[]> {
  const prefix = prefixFor(email);
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix));
  const items = await AsyncStorage.multiGet(keys);
  return items.map(([key, value]) => {
    if (value === null) throw new Error('Пробежка не найдена');
    const record: unknown = JSON.parse(value);
    if (!validRecord(record) || prefix + record.id !== key) throw new Error('Некорректная запись');
    return record;
  });
}
