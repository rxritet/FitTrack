import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DiaryScreen, ExercisesScreen, TimerScreen, WorkoutScreen } from '../screens/Screens';
import { RunScreen } from '../screens/RunScreen';
import { ExerciseDetailScreen } from '../screens/ExerciseDetailScreen';

export type RootStackParams = {
  Main: undefined;
  Timer: { mode: 'workout' | 'run'; sessionId: string };
  Run: undefined;
  ExerciseDetail: { id: number; name: string; category: string };
};

type TabParams = { Exercises: undefined; Workout: undefined; Diary: undefined };
const Tabs = createBottomTabNavigator<TabParams>();
const Stack = createNativeStackNavigator<RootStackParams>();

function MainTabs() {
  return (
    <Tabs.Navigator screenOptions={{
      headerShown: false,
      tabBarStyle: { backgroundColor: '#1d2621', borderTopColor: '#344238' },
      tabBarActiveTintColor: '#9ce5b0',
      tabBarInactiveTintColor: '#87958b',
    }}>
      <Tabs.Screen name="Exercises" component={ExercisesScreen} options={{ title: 'Упражнения' }} />
      <Tabs.Screen name="Workout" component={WorkoutScreen} options={{ title: 'Тренировка' }} />
      <Tabs.Screen name="Diary" component={DiaryScreen} options={{ title: 'Дневник' }} />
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
