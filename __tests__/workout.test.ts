import workoutReducer, {
  addExercise, changeValue, completeSet, endRest, pauseRest, resumeRest, startWorkout,
} from '../src/store/workoutSlice';

const exercise = { id: 1, name: 'Приседания', category: 'Ноги' };

function startedWorkout() {
  let state = workoutReducer(undefined, addExercise(exercise));
  state = workoutReducer(state, changeValue({ id: 1, field: 'sets', delta: -1 }));
  return workoutReducer(state, startWorkout({ id: 'workout-1', startedAt: 1_000 }));
}

describe('Силовая тренировка', () => {
  test('отмечает подход, запускает отдых и завершает тренировку после последнего подхода', () => {
    let state = workoutReducer(startedWorkout(), completeSet(2_000));
    expect(state.active).toMatchObject({ completedSets: 1, exerciseIndex: 0, restUntil: 62_000, finishedAt: null });

    state = workoutReducer(state, endRest());
    state = workoutReducer(state, completeSet(65_000));
    expect(state.active).toMatchObject({ exerciseIndex: 1, finishedAt: 65_000, restUntil: null });
  });

  test('не засчитывает повторный подход во время отдыха', () => {
    const state = workoutReducer(startedWorkout(), completeSet(2_000));
    expect(workoutReducer(state, completeSet(3_000))).toEqual(state);
  });

  test('пауза сохраняет остаток отдыха, а продолжение учитывает время паузы', () => {
    let state = workoutReducer(startedWorkout(), completeSet(2_000));
    state = workoutReducer(state, pauseRest(17_000));
    expect(state.active).toMatchObject({ restUntil: null, pausedRemaining: 45_000 });

    state = workoutReducer(state, resumeRest(100_000));
    expect(state.active).toMatchObject({ restUntil: 145_000, pausedRemaining: null });
  });
});
