import names from '../src/services/exerciseNames.ru.json';
import { fetchExercises, fetchExerciseDetail } from '../src/services/exercises';

afterEach(() => jest.restoreAllMocks());

test('все названия локального словаря написаны по-русски', () => {
  expect(Object.keys(names).length).toBeGreaterThanOrEqual(988);
  for (const name of Object.values(names)) {
    expect(name).toMatch(/[а-яё]/i);
    expect(name).not.toMatch(/[a-z]/i);
  }
});

test('каталог и описание используют русский текст при английском ответе', async () => {
  const item = { id: 9, category: { id: 10 }, equipment: [{ id: 10 }],
    translations: [{ language: 2, name: 'Swing', description: 'Swing a kettlebell.' }] };
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ results: [item] })))
    .mockResolvedValueOnce(new Response(JSON.stringify(item)));
  expect((await fetchExercises(0, null)).items[0]).toEqual({ id: 9, name: 'Махи гирей двумя руками', category: 'Пресс' });
  expect((await fetchExerciseDetail(9)).description).toContain('гиря');
});

test.each([{ translations: [] }, { translations: undefined }])('локальное название доступно без перевода ($translations)', async ({ translations }) => {
  const results = [{ id: 9, translations }, { id: 999999, translations }];
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ results })));
  expect((await fetchExercises(0, null)).items).toEqual([
    { id: 9, name: 'Махи гирей двумя руками', category: 'Другая группа' },
  ]);
});

test.each(['каталог', 'карточка'])('%s завершает зависший запрос и позволяет повторить', async kind => {
  jest.useFakeTimers();
  try {
    const request = () => kind === 'каталог' ? fetchExercises(0, null) : fetchExerciseDetail(9);
    const mock = jest.spyOn(globalThis, 'fetch')
      .mockImplementationOnce((_url, init) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [], translations: [] })));
    const pending = request();
    jest.advanceTimersByTime(15_000);
    expect(mock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await expect(pending).rejects.toThrow();
    await expect(request()).resolves.toBeDefined();
  } finally {
    jest.useRealTimers();
  }
});

test('каталог пропускает упражнения с некорректными ID', async () => {
  const results = [0, -1, 1.5].map(id => ({ id, translations: [{ name: 'Упражнение' }] }));
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ results })));
  expect((await fetchExercises(0, null)).items).toEqual([]);
});

test('каталог оставляет одну карточку для каждого ID на странице', async () => {
  const results = [{ id: 9 }, { id: 9 }];
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ results })));
  expect((await fetchExercises(0, null)).items.map(item => item.id)).toEqual([9]);
});
