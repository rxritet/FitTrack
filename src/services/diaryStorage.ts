import AsyncStorage from '@react-native-async-storage/async-storage';

export function isDiaryTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(new Date(value).getTime());
}

export async function readRecords<T extends { id: string }>(
  prefix: string,
  isRecord: (value: unknown) => value is T,
) {
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix));
  if (keys.length === 0) return { records: [], skipped: 0 };
  const rows = await AsyncStorage.multiGet(keys);
  const records: T[] = [];
  for (const [key, raw] of rows) {
    if (raw === null) continue;
    let record: unknown;
    try {
      record = JSON.parse(raw);
    } catch {
      continue;
    }
    if (isRecord(record) && prefix + record.id === key) records.push(record);
  }
  return { records, skipped: keys.length - records.length };
}

const pendingWrites = new Map<string, Promise<void>>();

export async function writeRecord(prefix: string, record: { id: string }) {
  const key = prefix + record.id;
  const serialized = JSON.stringify(record);
  const previous = pendingWrites.get(key) ?? Promise.resolve();
  const write = previous.catch(() => undefined).then(async () => {
    const existing = await AsyncStorage.getItem(key);
    if (existing === serialized) return;
    if (existing !== null) throw new Error('Этот идентификатор уже занят другой записью');
    await AsyncStorage.setItem(key, serialized);
  });
  pendingWrites.set(key, write);
  try {
    await write;
  } finally {
    if (pendingWrites.get(key) === write) pendingWrites.delete(key);
  }
}
