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

test('локальное название доступно при пустом переводе, неизвестные ID без имени пропускаются', async () => {
  const results = [{ id: 9, translations: [] }, { id: 999999, translations: [] }];
  jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ results })));
  expect((await fetchExercises(0, null)).items).toEqual([
    { id: 9, name: 'Махи гирей двумя руками', category: 'Другая группа' },
  ]);
});
