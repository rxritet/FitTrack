import { act, type ComponentProps } from 'react';
import { Alert } from 'react-native';
import { Provider } from 'react-redux';
import { createRoot } from 'test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TimerScreen } from '../src/screens/Screens';
import { store } from '../src/store/store';
import { addExercise, changeValue, completeSet, resetWorkout, startWorkout } from '../src/store/workoutSlice';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Icon' }));
jest.mock('@react-navigation/native', () => ({}));
jest.mock('../src/services/authContext', () => ({ useAuth: () => ({ email: 'a@example.com' }) }));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native/Libraries/Components/Pressable/Pressable', () => ({ default: 'Pressable' }));

test('после сбоя сохранения можно подтвердить выход и начать новую тренировку', async () => {
  const root = createRoot();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const props = {
    route: { params: { mode: 'workout', sessionId: 'one' } },
    navigation: { isFocused: () => true, goBack: jest.fn() },
  } as unknown as ComponentProps<typeof TimerScreen>;
  store.dispatch(addExercise({ id: 9, name: 'Махи', category: 'Пресс' }));
  store.dispatch(changeValue({ id: 9, field: 'sets', delta: -2 }));
  store.dispatch(startWorkout({ id: 'one', startedAt: 1 }));
  store.dispatch(completeSet(2));
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  const buttons = () => root.container.queryAll(node => node.type === 'Pressable');
  try {
    await act(async () => { root.render(<Provider store={store}><TimerScreen {...props} /></Provider>); });
    await act(async () => { buttons()[0].props.onPress(); });
    expect(JSON.stringify(root.container.toJSON())).toContain('Не удалось сохранить');
    expect(buttons()).toHaveLength(2);
    await act(async () => { buttons()[1].props.onPress(); });
    expect(store.getState().workout.active?.id).toBe('one');
    await act(async () => { alert.mock.calls[0][2]?.find(b => b.style === 'destructive')?.onPress?.(); });
    expect(store.getState().workout.active).toBeNull();
    expect(store.getState().workout.exercises).toHaveLength(1);
    expect(props.navigation.goBack).toHaveBeenCalledTimes(1);
    await act(async () => { store.dispatch(startWorkout({ id: 'two', startedAt: 3 })); });
    expect(store.getState().workout.active?.id).toBe('two');
  } finally {
    await act(async () => root.unmount());
    store.dispatch(resetWorkout());
    alert.mockRestore();
  }
});
