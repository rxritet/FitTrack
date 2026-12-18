import { createContext, useContext } from 'react';
export const AuthContext = createContext<{ email: string; signOut: () => Promise<void> } | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('Аккаунт недоступен');
  return value;
}
