import workoutReducer, {
  addExercise, changeValue, completeSet, endRest, finishWorkout, pauseRest, resumeRest, startWorkout,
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

test('переход использует отдых завершённого упражнения из снимка плана', () => {
  let state = workoutReducer(undefined, addExercise(exercise));
  state = workoutReducer(state, addExercise({ ...exercise, id: 2 }));
  state = workoutReducer(state, changeValue({ id: 1, field: 'sets', delta: -2 }));
  state = workoutReducer(state, changeValue({ id: 1, field: 'nextRestSeconds', delta: 1 }));
  state = workoutReducer(state, startWorkout({ id: 'two', startedAt: 0 }));
  state = workoutReducer(state, changeValue({ id: 1, field: 'nextRestSeconds', delta: -1 }));
  state = workoutReducer(state, completeSet(1000));
  expect(state.active).toMatchObject({ exerciseIndex: 1, completedSets: 0, restUntil: 106000 });
  state = workoutReducer(state, endRest());
  expect(workoutReducer(state, completeSet(2000)).active?.restUntil).toBe(62000);
});

test('нулевые интервалы пропускают обе паузы', () => {
  let state = workoutReducer(undefined, addExercise(exercise));
  state = workoutReducer(state, addExercise({ ...exercise, id: 2 }));
  for (const field of ['restSeconds', 'nextRestSeconds'] as const) {
    state = workoutReducer(state, changeValue({ id: 1, field, delta: -100 }));
  }
  state = workoutReducer(state, startWorkout({ id: 'zero', startedAt: 0 }));
  for (let time = 1; time <= 3; time++) state = workoutReducer(state, completeSet(time));
  expect(state.active).toMatchObject({ exerciseIndex: 1, restUntil: null });
});

test.each([62_000, 62_100])('пауза в %i мс не блокирует подход после истечения отдыха', time => {
  const resting = workoutReducer(startedWorkout(), completeSet(2_000));
  const ready = workoutReducer(resting, pauseRest(time));
  expect(ready.active).toMatchObject({ restUntil: null, pausedRemaining: null });
  expect(workoutReducer(ready, completeSet(65_000)).active?.finishedAt).toBe(65_000);
});

test('запоздалое завершение другой сессии не сбрасывает текущую тренировку', () => {
  const state = startedWorkout();
  expect(workoutReducer(state, finishWorkout('previous'))).toEqual(state);
  expect(workoutReducer(state, finishWorkout('workout-1')).active).toBeNull();
});

test('сдвиг часов не завершает тренировку раньше начала', () => {
  let state = workoutReducer(startedWorkout(), completeSet(2_000));
  state = workoutReducer(state, endRest());
  state = workoutReducer(state, completeSet(900));
  expect(state.active?.finishedAt).toBe(1_000);
});
