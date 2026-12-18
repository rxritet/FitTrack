import AsyncStorage from '@react-native-async-storage/async-storage';

export type Account = { email: string; password: string };
const accountsKey = '@fittrack/accounts';
const sessionKey = '@fittrack/session';
const normalize = (email: string) => email.trim().toLowerCase();
const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

async function accounts(): Promise<Account[]> {
  const raw = await AsyncStorage.getItem(accountsKey);
  if (raw === null) return [];
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data) || !data.every((item: unknown) => typeof item === 'object' && item !== null && typeof (item as Account).email === 'string' && typeof (item as Account).password === 'string')) throw new Error('Не удалось прочитать аккаунты');
  return data as Account[];
}

export async function register(email: string, password: string): Promise<string> {
  email = normalize(email);
  if (!validEmail(email)) throw new Error('Введите корректную почту');
  const list = await accounts();
  if (list.some((item) => item.email === email)) throw new Error('Аккаунт с такой почтой уже существует');
  await AsyncStorage.setItem(accountsKey, JSON.stringify([...list, { email, password }]));
  await AsyncStorage.setItem(sessionKey, email);
  return email;
}

export async function login(email: string, password: string): Promise<string> {
  email = normalize(email);
  if (!validEmail(email)) throw new Error('Введите корректную почту');
  if (!(await accounts()).some((item) => item.email === email && item.password === password)) throw new Error('Неверная почта или пароль');
  await AsyncStorage.setItem(sessionKey, email);
  return email;
}

export async function restoreSession(): Promise<string | null> {
  const email = await AsyncStorage.getItem(sessionKey);
  if (email === null) return null;
  return (await accounts()).some((item) => item.email === email) ? email : null;
}
export async function logout(): Promise<void> { await AsyncStorage.removeItem(sessionKey); }
