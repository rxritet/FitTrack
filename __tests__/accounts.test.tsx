import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthActions } from '../src/screens/AuthScreen';
import { login, logout, register, restoreSession } from '../src/services/accountStorage';
import { loadWorkouts, saveWorkout } from '../src/services/workoutStorage';
import { loadRuns, saveRun } from '../src/services/runStorage';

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
  await expect(restoreSession()).resolves.toBe('user@example.com');
  await logout();
  await expect(restoreSession()).resolves.toBeNull();
  await expect(login('USER@example.com', 'неверный')).rejects.toThrow();
  await expect(login('USER@example.com', '123')).resolves.toBe('user@example.com');
  await expect(register('user@example.com', '')).rejects.toThrow();
  await expect(register('invalid', '')).rejects.toThrow();
});

test('дневники тренировок и пробежек изолированы между аккаунтами', async () => {
  const workout = { id: '1', startedAt: 1, finishedAt: 2, exercises: [{ id: 1, name: 'Присед', category: 'Ноги', sets: 3, reps: 10, restSeconds: 60 }] };
  const run = { id: '2', startedAt: 1, finishedAt: 2, durationMs: 1, distanceMeters: 10, start: { latitude: 0, longitude: 0 }, finish: { latitude: 1, longitude: 1 } };
  await saveWorkout('a@example.com', workout);
  await saveRun('a@example.com', run);
  expect(await loadWorkouts('a@example.com')).toEqual([workout]);
  expect(await loadRuns('a@example.com')).toEqual([run]);
  expect(await loadWorkouts('b@example.com')).toEqual([]);
  expect(await loadRuns('b@example.com')).toEqual([]);
});
