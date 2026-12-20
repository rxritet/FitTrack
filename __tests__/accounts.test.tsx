import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthActions } from '../src/screens/AuthScreen';
import { login, logout, register, restoreSession } from '../src/services/accountStorage';
import { loadWorkouts, saveWorkout } from '../src/services/workoutStorage';
import { loadRuns, saveRun } from '../src/services/runStorage';

jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: async (size: number) => new Uint8Array(require('node:crypto').randomBytes(size)),
}));

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

beforeEach(async () => { await AsyncStorage.clear(); });

test('кнопки входа и регистрации вызывают соответствующие действия', () => {
  const onLogin = jest.fn(); const onRegister = jest.fn();
  const actions = AuthActions({ onLogin, onRegister, disabled: false });
  const [loginButton, registerButton] = actions.props.children;
  loginButton.props.onPress(); registerButton.props.onPress();
  expect(onLogin).toHaveBeenCalledTimes(1);
  expect(onRegister).toHaveBeenCalledTimes(1);
});

test('регистрация, выход, вход и восстановление сессии', async () => {
  await expect(register('  USER@example.com ', '123')).resolves.toBe('user@example.com');
  const [stored] = JSON.parse((await AsyncStorage.getItem('@fittrack/accounts'))!);
  expect(stored).not.toHaveProperty('password');
  expect(stored.passwordHash.algorithm).toBe('pbkdf2-sha256');
  await expect(restoreSession()).resolves.toBe('user@example.com');
  await logout();
  await expect(restoreSession()).resolves.toBeNull();
  await expect(login('USER@example.com', 'неверный')).rejects.toThrow();
  await expect(login('USER@example.com', '123')).resolves.toBe('user@example.com');
  await expect(register('user@example.com', '123')).rejects.toThrow();
  await expect(register('invalid', '123')).rejects.toThrow();
}, 30_000);

test('дневники тренировок и пробежек изолированы между аккаунтами', async () => {
  const workout = { id: '1', startedAt: 1, finishedAt: 2, exercises: [{ id: 1, name: 'Присед', category: 'Ноги', sets: 3, reps: 10, restSeconds: 60 }] };
  const run = { id: '2', startedAt: 1, finishedAt: 2, durationMs: 1, distanceMeters: 10, start: { latitude: 0, longitude: 0 }, finish: { latitude: 1, longitude: 1 } };
  await saveWorkout('a@example.com', workout);
  await saveRun('a@example.com', run);
  expect((await loadWorkouts('a@example.com')).records).toEqual([workout]);
  expect((await loadRuns('a@example.com')).records).toEqual([run]);
  expect((await loadWorkouts('b@example.com')).records).toEqual([]);
  expect((await loadRuns('b@example.com')).records).toEqual([]);
});

test('дневник пропускает повреждённые записи без удаления и читает старый формат', async () => {
  const email = 'a@example.com';
  const prefix = '@fittrack/account/a%40example.com/workout/';
  const exercise = { id: 1, name: 'Присед', category: 'Ноги', sets: 3, reps: 10, restSeconds: 60 };
  const workout = { id: '1', startedAt: 1, finishedAt: 2, exercises: [exercise] };
  await saveWorkout(email, workout);
  await AsyncStorage.setItem(prefix + '2', '{');
  await AsyncStorage.setItem(prefix + '3', JSON.stringify(workout));
  await AsyncStorage.setItem(prefix + '4', JSON.stringify({
    ...workout, id: '4', exercises: [{ ...exercise, sets: 1.5 }],
  }));
  expect(await loadWorkouts(email)).toEqual({ records: [workout], skipped: 3 });
  expect(await AsyncStorage.getItem(prefix + '2')).toBe('{');
});

test('ошибка хранилища не считается пустым дневником', async () => {
  await AsyncStorage.setItem('@fittrack/account/a%40example.com/run/1', '{}');
  jest.mocked(AsyncStorage.multiGet).mockRejectedValueOnce(new Error('storage unavailable'));
  await expect(loadRuns('a@example.com')).rejects.toThrow('storage unavailable');
});

test('регистрация с пустым паролем не создаёт аккаунт', async () => {
  await expect(register('a@example.com', '   ')).rejects.toThrow('Введите пароль');
  expect(await AsyncStorage.getItem('@fittrack/accounts')).toBeNull();
});

test('без активной сессии все старые пароли заменяются хешами с разными солями', async () => {
  const key = '@fittrack/accounts';
  const password = ' Пароль 🏃 ';
  await AsyncStorage.setItem(key, JSON.stringify([
    { email: 'a@example.com', password },
    { email: 'b@example.com', password },
  ]));
  await expect(restoreSession()).resolves.toBeNull();
  const raw = (await AsyncStorage.getItem(key))!;
  expect(raw).not.toContain(password);
  const [first, second] = JSON.parse(raw);
  expect(first.passwordHash.salt).not.toBe(second.passwordHash.salt);
  expect(first.passwordHash.hash).not.toBe(second.passwordHash.hash);
  const { pbkdf2Sync } = require('node:crypto');
  const salt = require('node:buffer').Buffer.from(first.passwordHash.salt, 'hex');
  expect(first.passwordHash.hash).toBe(pbkdf2Sync(password, salt, 600_000, 32, 'sha256').toString('hex'));
  await expect(login('b@example.com', password)).resolves.toBe('b@example.com');
  expect(await AsyncStorage.getItem(key)).toBe(raw);
}, 30_000);

test('при сбое записи миграция сохраняет исходные данные и повторяется с активной сессией', async () => {
  const email = 'a@example.com';
  const key = '@fittrack/accounts';
  const legacy = JSON.stringify([{ email, password: 'old-test' }]);
  await AsyncStorage.setItem(key, legacy);
  await AsyncStorage.setItem('@fittrack/session', email);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('storage unavailable'));
  await expect(restoreSession()).rejects.toThrow('storage unavailable');
  expect(await AsyncStorage.getItem(key)).toBe(legacy);
  await expect(restoreSession()).resolves.toBe(email);
  expect(await AsyncStorage.getItem(key)).not.toContain('old-test');
}, 30_000);

test('неизвестный формат хеша не перезаписывается при миграции', async () => {
  const raw = JSON.stringify([{ email: 'a@example.com', passwordHash: { algorithm: 'unknown' } }]);
  await AsyncStorage.setItem('@fittrack/accounts', raw);
  await expect(restoreSession()).rejects.toThrow('Не удалось прочитать аккаунты');
  expect(await AsyncStorage.getItem('@fittrack/accounts')).toBe(raw);
});

test('при сбое записи сессии после регистрации предлагает войти в уже созданный аккаунт', async () => {
  const email = 'new@example.com';
  const write = AsyncStorage.setItem;
  const save = jest.mocked(write).getMockImplementation()!;
  jest.mocked(write).mockImplementationOnce(save).mockRejectedValueOnce(new Error('disk full'));
  await expect(register(email, 'test')).rejects.toThrow('Аккаунт создан');
  await expect(restoreSession()).resolves.toBeNull();
  await expect(login(email, 'test')).resolves.toBe(email);
}, 30_000);

test('повреждённая запись не блокирует остальные аккаунты и не удаляется при миграции', async () => {
  const key = '@fittrack/accounts';
  const email = 'ok@example.com';
  const damaged = { email: 'broken@example.com', passwordHash: { algorithm: 'unknown' } };
  await AsyncStorage.setItem(key, JSON.stringify([damaged, { email, password: 'legacy' }]));
  await AsyncStorage.setItem('@fittrack/session', email);
  await expect(restoreSession()).resolves.toBe(email);
  await logout();
  await expect(login(email, 'legacy')).resolves.toBe(email);
  await expect(register(damaged.email, 'new')).rejects.toThrow();
  const raw = (await AsyncStorage.getItem(key))!;
  expect(JSON.parse(raw)[0]).toEqual(damaged);
  expect(raw).not.toContain('legacy');
}, 30_000);

test('повтор сохранения допустим только для той же тренировки или пробежки', async () => {
  const email = 'a@example.com';
  const exercise = { id: 1, name: 'Присед', category: 'Ноги', sets: 3, reps: 10, restSeconds: 60 };
  const workout = { id: '1', startedAt: 1, finishedAt: 2, exercises: [exercise] };
  const point = { latitude: 1, longitude: 1 };
  const run = { id: '1', startedAt: 1, finishedAt: 2, durationMs: 1, distanceMeters: 0, start: point, finish: point };
  await saveWorkout(email, workout);
  await saveWorkout(email, workout);
  await saveRun(email, run);
  await saveRun(email, run);
  await expect(saveWorkout(email, { ...workout, finishedAt: 3 })).rejects.toThrow();
  await expect(saveRun(email, { ...run, finishedAt: 3 })).rejects.toThrow();
  expect((await loadWorkouts(email)).records).toEqual([workout]);
  expect((await loadRuns(email)).records).toEqual([run]);
});

test('пустой дневник не запрашивает значения для пустого списка ключей', async () => {
  jest.mocked(AsyncStorage.multiGet).mockClear();
  await expect(loadRuns('a@example.com')).resolves.toEqual({ records: [], skipped: 0 });
  expect(AsyncStorage.multiGet).not.toHaveBeenCalled();
});

test('параллельные сохранения с одинаковым ID не перезаписывают первую пробежку', async () => {
  const email = 'a@example.com';
  const point = { latitude: 0, longitude: 0 };
  const run = { id: 'race', startedAt: 1, finishedAt: 2, durationMs: 1, distanceMeters: 0, start: point, finish: point };
  const [first, second] = await Promise.allSettled([saveRun(email, run), saveRun(email, { ...run, distanceMeters: 42 })]);
  expect(first.status).toBe('fulfilled');
  expect(second.status).toBe('rejected');
  expect((await loadRuns(email)).records).toEqual([run]);
});

test('дневник пропускает записи с датой за пределами диапазона Date', async () => {
  const point = { latitude: 0, longitude: 0 };
  const invalid = { id: 'date', startedAt: 1, finishedAt: 9e15, durationMs: 1, distanceMeters: 0, start: point, finish: point };
  await AsyncStorage.setItem('@fittrack/account/a%40example.com/run/date', JSON.stringify(invalid));
  await expect(loadRuns('a@example.com')).resolves.toEqual({ records: [], skipped: 1 });
});
