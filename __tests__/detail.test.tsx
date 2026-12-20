import { act, type ComponentProps } from 'react';
import { Provider } from 'react-redux';
import { createRoot } from 'test-renderer';
import { ExerciseDetailScreen } from '../src/screens/ExerciseDetailScreen';
import { store } from '../src/store/store';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon' }));

test('без сети карточка показывает локальное описание и повтор запроса', async () => {
  const root = createRoot();
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));
  const props = { route: { params: { id: 9, name: 'Махи гирей двумя руками', category: 'Пресс' } } } as ComponentProps<typeof ExerciseDetailScreen>;
  try {
    await act(async () => { root.render(<Provider store={store}><ExerciseDetailScreen {...props} /></Provider>); });
    const content = JSON.stringify(root.container.toJSON());
    expect(content).toContain('Повторить');
    expect(content).toContain('Движение гири');
  } finally {
    fetchMock.mockRestore();
    await act(async () => root.unmount());
  }
});

test('закрытие карточки отменяет сетевой запрос описания', async () => {
  const root = createRoot();
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementationOnce((_url, init) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  const props = { route: { params: { id: 9, name: 'Махи гирей', category: 'Пресс' } } } as ComponentProps<typeof ExerciseDetailScreen>;
  try {
    await act(async () => { root.render(<Provider store={store}><ExerciseDetailScreen {...props} /></Provider>); });
    await act(async () => root.unmount());
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  } finally {
    fetchMock.mockRestore();
  }
});
