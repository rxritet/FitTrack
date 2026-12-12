import type { Exercise } from '../types/exercise';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export type ExerciseDetail = { description: string; author: string; license: string };

export async function fetchExerciseDetail(id: number): Promise<ExerciseDetail> {
  const response = await fetch(`https://wger.de/api/v2/exerciseinfo/${id}/`, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Не удалось загрузить упражнение');
  const data: unknown = await response.json();
  if (!isRecord(data) || !Array.isArray(data.translations)) throw new Error('Некорректный ответ сервера');
  const translations = data.translations.filter(isRecord);
  const translation = translations.find((entry) => entry.language === 2 && typeof entry.description === 'string')
    ?? translations.find((entry) => typeof entry.description === 'string');
  const raw = translation && typeof translation.description === 'string' ? translation.description : '';
  const description = raw.replace(/<\/(p|li|h[1-6])>/gi, '\n').replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
  return {
    description,
    author: typeof translation?.license_author === 'string' ? translation.license_author : '',
    license: typeof translation?.license_title === 'string' ? translation.license_title : '',
  };
}

export async function fetchExercises(offset: number, category: number | null): Promise<{ items: Exercise[]; hasNext: boolean }> {
  const categoryQuery = category === null ? '' : `&category=${category}`;
  const response = await fetch(`https://wger.de/api/v2/exerciseinfo/?limit=20&offset=${offset}${categoryQuery}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Не удалось загрузить упражнения');
  const data: unknown = await response.json();
  if (!isRecord(data) || !Array.isArray(data.results)) throw new Error('Некорректный ответ сервера');

  const items = data.results.flatMap((item: unknown): Exercise[] => {
    if (!isRecord(item) || typeof item.id !== 'number' || !Array.isArray(item.translations)) return [];
    const translations = item.translations.filter(isRecord);
    const named = translations.filter((translation) => typeof translation.name === 'string' && translation.name.trim());
    const translation = named.find((entry) => entry.language === 2) ?? named[0];
    if (!translation || typeof translation.name !== 'string') return [];
    const category = isRecord(item.category) && typeof item.category.name === 'string'
      ? item.category.name
      : 'Другая группа';
    return [{ id: item.id, name: translation.name, category }];
  });
  return { items, hasNext: typeof data.next === 'string' };
}
