import { act, type ComponentProps } from 'react';
import { createRoot } from 'test-renderer';
import { DiaryScreen } from '../src/screens/Screens';
import { loadRuns } from '../src/services/runStorage';
import { loadWorkouts } from '../src/services/workoutStorage';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon' }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]) }));
jest.mock('../src/services/authContext', () => ({ useAuth: () => ({ email: 'a@example.com' }) }));
jest.mock('../src/services/runStorage', () => ({ loadRuns: jest.fn() }));
jest.mock('../src/services/workoutStorage', () => ({ loadWorkouts: jest.fn() }));
jest.mock('react-native/Libraries/Components/Pressable/Pressable', () => ({ default: 'Pressable' }));

test('дневник показывает доступные записи и даёт повторить чтение после частичного сбоя', async () => {
  const root = createRoot();
  const point = { latitude: 1, longitude: 1 };
  jest.mocked(loadRuns).mockResolvedValue({
    records: [{ id: '1', startedAt: 1, finishedAt: 2, durationMs: 1, distanceMeters: 10, start: point, finish: point }],
    skipped: 0,
  });
  jest.mocked(loadWorkouts).mockRejectedValueOnce(new Error('read failed')).mockResolvedValue({ records: [], skipped: 0 });
  const hasText = (value: string) => root.container.queryAll(node => node.children.includes(value)).length > 0;
  try {
    await act(async () => root.render(<DiaryScreen {...({} as ComponentProps<typeof DiaryScreen>)} />));
    expect(hasText('Пробежка')).toBe(true);
    expect(hasText('Не удалось загрузить силовые тренировки.')).toBe(true);
    const retry = root.container.queryAll(node => node.type === 'Pressable')[0];
    await act(async () => { retry.props.onPress(); });
    expect(hasText('Пробежка')).toBe(true);
    expect(hasText('Не удалось загрузить силовые тренировки.')).toBe(false);
  } finally {
    await act(async () => root.unmount());
  }
});
