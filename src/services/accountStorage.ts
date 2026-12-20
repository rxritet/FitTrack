import AsyncStorage from '@react-native-async-storage/async-storage';
import { hashPassword, isPasswordHash, verifyPassword, type PasswordHash } from './password';

export type Account = { email: string; passwordHash: PasswordHash };
const accountsKey = '@fittrack/accounts';
const sessionKey = '@fittrack/session';
const normalize = (email: string) => email.trim().toLowerCase();
const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

async function accounts(): Promise<{ list: Account[]; damaged: boolean }> {
  const raw = await AsyncStorage.getItem(accountsKey);
  if (raw === null) return { list: [], damaged: false };
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('Не удалось прочитать аккаунты');

  const list: Account[] = [];
  let migrated = false;
  for (const [index, item] of (data as unknown[]).entries()) {
    if (!item || typeof item !== 'object' || !('email' in item) || typeof item.email !== 'string') continue;
    const email = item.email;
    if ('passwordHash' in item && isPasswordHash(item.passwordHash)) {
      list.push({ email, passwordHash: item.passwordHash });
      if (!('password' in item)) continue;
      data[index] = { email, passwordHash: item.passwordHash };
    } else if (!('passwordHash' in item) && 'password' in item && typeof item.password === 'string') {
      const account = { email, passwordHash: await hashPassword(item.password) };
      list.push(account);
      data[index] = account;
    } else {
      continue;
    }
    migrated = true;
  }
  if (data.length && !list.length) throw new Error('Не удалось прочитать аккаунты');
  // Preserve unreadable rows at their original positions when migrating healthy accounts.
  if (migrated) await AsyncStorage.setItem(accountsKey, JSON.stringify(data));
  return { list, damaged: list.length !== data.length };
}

export async function register(email: string, password: string): Promise<string> {
  email = normalize(email);
  if (!validEmail(email)) throw new Error('Введите корректную почту');
  if (!password.trim()) throw new Error('Введите пароль');
  const { list, damaged } = await accounts();
  if (damaged) throw new Error('Часть аккаунтов повреждена. Доступен только вход в существующий аккаунт.');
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
  const account = (await accounts()).list.find(item => item.email === email);
  if (!account || !(await verifyPassword(password, account.passwordHash))) {
    throw new Error('Неверная почта или пароль');
  }
  await AsyncStorage.setItem(sessionKey, email);
  return email;
}

export async function restoreSession(): Promise<string | null> {
  const { list } = await accounts();
  const email = await AsyncStorage.getItem(sessionKey);
  if (email === null) return null;
  return list.some((item) => item.email === email) ? email : null;
}
export async function logout(): Promise<void> { await AsyncStorage.removeItem(sessionKey); }
