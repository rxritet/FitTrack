import { NavigationContainer } from '@react-navigation/native';
import { Provider } from 'react-redux';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppNavigator } from './src/navigation/AppNavigator';
import { store } from './src/store/store';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { AuthScreen } from './src/screens/AuthScreen';
import { AuthContext } from './src/services/authContext';
import { logout, restoreSession } from './src/services/accountStorage';
import { resetWorkout } from './src/store/workoutSlice';

function AppContent() {
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setLoading(true); setError(false);
    restoreSession().then((value) => { if (current) setEmail(value); }).catch(() => { if (current) setError(true); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [retry]);
  if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#b7f28d" />;
  if (error) return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Text style={{ color: '#f3f7f4' }}>Не удалось прочитать аккаунт.</Text><Pressable accessibilityRole="button" onPress={() => setRetry((value) => value + 1)}><Text style={{ color: '#b7f28d', padding: 20 }}>Повторить</Text></Pressable></View>;
  if (!email) return <AuthScreen onAuthenticated={setEmail} />;
  return <AuthContext.Provider value={{ email, signOut: async () => { await logout(); store.dispatch(resetWorkout()); setEmail(null); } }}><NavigationContainer><AppNavigator /></NavigationContainer></AuthContext.Provider>;
}

export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#101513' }}>
          <StatusBar style="light" />
          <AppContent />
        </SafeAreaView>
      </SafeAreaProvider>
    </Provider>
  );
}
