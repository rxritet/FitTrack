import AsyncStorage from '@react-native-async-storage/async-storage';

export async function readRecords<T extends { id: string }>(
  prefix: string,
  isRecord: (value: unknown) => value is T,
) {
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix));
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
