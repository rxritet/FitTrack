import { act } from 'react';
import { Provider } from 'react-redux';
import { createRoot } from 'test-renderer';
import { ExercisesScreen } from '../src/screens/Screens';
import { store } from '../src/store/store';
import { loadExercises } from '../src/store/exercisesSlice';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon' }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

test('при ошибке смены фильтра номер старой страницы не виден', async () => {
  const root = createRoot();
  const fetchMock = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] })))
    .mockRejectedValueOnce(new Error('offline'));
  const pages = () => root.container.queryAll(n => n.children.includes('Страница '));
  try {
    await store.dispatch(loadExercises({ offset: 40, category: null }));
    await act(async () => { root.render(<Provider store={store}><ExercisesScreen /></Provider>); });
    expect(pages()[0].children).toContain('3');
    await act(async () => { await store.dispatch(loadExercises({ offset: 0, category: 9 })); });
    expect(root.container.queryAll(n => n.children.includes('Повторить'))).toHaveLength(1);
    expect(pages()).toHaveLength(0);
  } finally {
    await act(async () => root.unmount());
    fetchMock.mockRestore();
  }
});
