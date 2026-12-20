import { act, type ComponentProps } from 'react';
import { Alert, AppState } from 'react-native';
import { createRoot } from 'test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RunScreen } from '../src/screens/RunScreen';

type Fix = { timestamp: number; coords: { latitude: number; longitude: number; accuracy: number } };
let mockFix: (value: Fix) => void;
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: async () => ({ granted: true }),
  watchPositionAsync: async (_options: unknown, callback: typeof mockFix) => {
    mockFix = callback;
    return { remove: jest.fn() };
  },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon' }));
let mockBack: () => void;
jest.mock('@react-navigation/native', () => ({
  usePreventRemove: (_enabled: boolean, callback: (event: { data: object }) => void) => {
    mockBack = () => callback({ data: {} });
  },
}));
jest.mock('../src/services/authContext', () => ({ useAuth: () => ({ email: 'a@example.com' }) }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native/Libraries/Components/Pressable/Pressable', () => ({ default: 'Pressable' }));

const props = { navigation: { goBack: jest.fn() } } as unknown as ComponentProps<typeof RunScreen>;
let root: ReturnType<typeof createRoot>;
let timestamp: number;
beforeEach(() => { root = createRoot(); timestamp = 0; });
const press = async (label: string) => {
  const button = root.container.queryAll(n => n.type === 'Pressable' && JSON.stringify(n.toJSON()).includes(label))[0];
  await act(async () => { button.props.onPress(); });
};
const fix = async (accuracy: number) => {
  await act(async () => { mockFix({ timestamp: ++timestamp, coords: { latitude: 42, longitude: 72, accuracy } }); });
};

test('после паузы предупреждает, если на новом участке нет точной точки', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const original = AppState.currentState;
  AppState.currentState = 'active';
  try {
    await act(async () => { root.render(<RunScreen {...props} />); });
    await press('Начать пробежку');
    await fix(8);
    await act(async () => { mockFix({ timestamp: timestamp - 1, coords: { latitude: 52, longitude: 72, accuracy: 8 } }); });
    expect(JSON.stringify(root.container.toJSON())).toContain('0.00');
    await press('Пауза');
    await press('Продолжить');
    for (const accuracy of [75, -1, NaN]) {
      await fix(accuracy);
      expect(JSON.stringify(root.container.toJSON())).toContain('Ожидаем сигнал GPS');
    }
    await press('Завершить пробежку');
    expect(alert.mock.calls[0][1]).toContain('последнего участка');
    await press('Продолжить');
    await fix(10);
    await press('Завершить пробежку');
    expect(JSON.stringify(root.container.toJSON())).toContain('Сохранить в дневник');
  } finally {
    await act(async () => root.unmount());
    AppState.currentState = original;
    alert.mockRestore();
  }
});

test('назад во время записи в дневник не предлагает удалить сохраняемую пробежку', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const original = AppState.currentState;
  AppState.currentState = 'active';
  let finishWrite!: () => void;
  const pending = new Promise<void>(resolve => { finishWrite = resolve; });
  jest.mocked(AsyncStorage.setItem).mockReturnValueOnce(pending);
  try {
    await act(async () => { root.render(<RunScreen {...props} />); });
    await press('Начать пробежку');
    await fix(5);
    await press('Завершить пробежку');
    await press('Сохранить в дневник');
    expect(AsyncStorage.setItem).toHaveBeenCalled();
    mockBack();
    expect(alert).not.toHaveBeenCalled();
    await act(async () => { finishWrite(); });
    expect(props.navigation.goBack).toHaveBeenCalledTimes(1);
  } finally {
    finishWrite();
    await act(async () => root.unmount());
    AppState.currentState = original;
    alert.mockRestore();
  }
});
