import AsyncStorage from '@react-native-async-storage/async-storage';
import { hashPassword, isPasswordHash, verifyPassword, type PasswordHash } from './password';

export type Account = { email: string; passwordHash: PasswordHash };
const accountsKey = '@fittrack/accounts';
const sessionKey = '@fittrack/session';
const normalize = (email: string) => email.trim().toLowerCase();
const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

async function accounts(): Promise<Account[]> {
  const raw = await AsyncStorage.getItem(accountsKey);
  if (raw === null) return [];
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('Не удалось прочитать аккаунты');

  const list: Account[] = [];
  let migrated = false;
  for (const item of data as unknown[]) {
    if (!item || typeof item !== 'object' || !('email' in item) || typeof item.email !== 'string') {
      throw new Error('Не удалось прочитать аккаунты');
    }
    if ('passwordHash' in item && isPasswordHash(item.passwordHash)) {
      list.push({ email: item.email, passwordHash: item.passwordHash });
      if ('password' in item) migrated = true;
    } else if (!('passwordHash' in item) && 'password' in item && typeof item.password === 'string') {
      list.push({ email: item.email, passwordHash: await hashPassword(item.password) });
      migrated = true;
    } else {
      throw new Error('Не удалось прочитать аккаунты');
    }
  }
  // Replace the legacy list only once all accounts have been converted.
  if (migrated) await AsyncStorage.setItem(accountsKey, JSON.stringify(list));
  return list;
}

export async function register(email: string, password: string): Promise<string> {
  email = normalize(email);
  if (!validEmail(email)) throw new Error('Введите корректную почту');
  if (!password.trim()) throw new Error('Введите пароль');
  const list = await accounts();
  if (list.some((item) => item.email === email)) throw new Error('Аккаунт с такой почтой уже существует');
  const passwordHash = await hashPassword(password);
  await AsyncStorage.setItem(accountsKey, JSON.stringify([...list, { email, passwordHash }]));
  try {
    await AsyncStorage.setItem(sessionKey, email);
  } catch {
    throw new Error('Аккаунт создан, но сохранить сессию не удалось. Нажмите «Войти», чтобы повторить вход.');
  }
  return email;
}

export async function login(email: string, password: string): Promise<string> {
  email = normalize(email);
  if (!validEmail(email)) throw new Error('Введите корректную почту');
  const account = (await accounts()).find(item => item.email === email);
  if (!account || !(await verifyPassword(password, account.passwordHash))) {
    throw new Error('Неверная почта или пароль');
  }
  await AsyncStorage.setItem(sessionKey, email);
  return email;
}

export async function restoreSession(): Promise<string | null> {
  const list = await accounts();
  const email = await AsyncStorage.getItem(sessionKey);
  if (email === null) return null;
  return list.some((item) => item.email === email) ? email : null;
}
export async function logout(): Promise<void> { await AsyncStorage.removeItem(sessionKey); }
