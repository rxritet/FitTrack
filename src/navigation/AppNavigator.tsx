import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ProfileScreen, DiaryScreen, ExercisesScreen, TimerScreen, WorkoutScreen } from '../screens/Screens';
import { RunScreen } from '../screens/RunScreen';
import { ExerciseDetailScreen } from '../screens/ExerciseDetailScreen';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type RootStackParams = {
  Main: undefined;
  Timer: { mode: 'workout' | 'run'; sessionId: string };
  Run: undefined;
  ExerciseDetail: { id: number; name: string; category: string };
};

export type TabParams = { Exercises: undefined; Workout: undefined; Diary: undefined; Profile: undefined };
const Tabs = createBottomTabNavigator<TabParams>();
const Stack = createNativeStackNavigator<RootStackParams>();

function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: { backgroundColor: '#141d19', borderTopColor: '#2b3930', height: 62 + Math.max(insets.bottom, 8), paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8) },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarActiveTintColor: '#b7f28d',
      tabBarInactiveTintColor: '#829288',
      tabBarIcon: ({ color, size, focused }) => {
        const icon = route.name === 'Exercises' ? (focused ? 'grid' : 'grid-outline')
          : route.name === 'Workout' ? (focused ? 'barbell' : 'barbell-outline')
          : route.name === 'Profile' ? (focused ? 'person' : 'person-outline')
          : (focused ? 'journal' : 'journal-outline');
        return <Ionicons name={icon} color={color} size={size} />;
      },
    })}>
      <Tabs.Screen name="Exercises" component={ExercisesScreen} options={{ title: 'Упражнения' }} />
      <Tabs.Screen name="Workout" component={WorkoutScreen} options={{ title: 'Тренировка' }} />
      <Tabs.Screen name="Diary" component={DiaryScreen} options={{ title: 'Дневник' }} />
      <Tabs.Screen name="Profile" component={ProfileScreen} options={{ title: 'Профиль' }} />
    </Tabs.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Timer" component={TimerScreen} options={{
        title: 'Таймер',
        headerStyle: { backgroundColor: '#101513' },
        headerTintColor: '#f3f7f4',
      }} />
      <Stack.Screen name="Run" component={RunScreen} options={{ title: 'Пробежка', headerStyle: { backgroundColor: '#101513' }, headerTintColor: '#f3f7f4' }} />
      <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={{ title: 'Упражнение', headerStyle: { backgroundColor: '#101513' }, headerTintColor: '#f3f7f4' }} />
    </Stack.Navigator>
  );
}
