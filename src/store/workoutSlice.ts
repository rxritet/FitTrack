import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Exercise, PlannedExercise } from '../types/exercise';

type ActiveWorkout = {
  id: string;
  startedAt: number;
  finishedAt: number | null;
  exercises: PlannedExercise[];
  exerciseIndex: number;
  completedSets: number;
  restUntil: number | null;
  pausedRemaining: number | null;
  restDuration: number;
};
const initialState: { exercises: PlannedExercise[]; active: ActiveWorkout | null } = { exercises: [], active: null };
const workoutSlice = createSlice({
  name: 'workout',
  initialState,
  reducers: {
    resetWorkout() { return initialState; },
    startWorkout(state, action: PayloadAction<{ id: string; startedAt: number }>) {
      if (state.exercises.length && !state.active) {
        state.active = { ...action.payload, finishedAt: null, exercises: state.exercises.map((exercise) => ({ ...exercise })), exerciseIndex: 0, completedSets: 0, restUntil: null, pausedRemaining: null, restDuration: 0 };
      }
    },
    completeSet(state, action: PayloadAction<number>) {
      const active = state.active;
      if (!active || active.restUntil !== null || active.pausedRemaining !== null) return;
      const exercise = active.exercises[active.exerciseIndex];
      if (!exercise) return;
      active.completedSets += 1;
      const restSeconds = active.completedSets >= exercise.sets ? exercise.nextRestSeconds : exercise.restSeconds;
      if (active.completedSets >= exercise.sets) {
        active.exerciseIndex += 1;
        active.completedSets = 0;
      }
      if (active.exerciseIndex >= active.exercises.length) active.finishedAt = Math.max(active.startedAt, action.payload);
      if (restSeconds > 0 && active.exerciseIndex < active.exercises.length) {
        active.restDuration = restSeconds * 1000;
        active.restUntil = action.payload + active.restDuration;
      }
    },
    pauseRest(state, action: PayloadAction<number>) {
      const active = state.active;
      if (active?.restUntil != null) {
        const remaining = active.restUntil - action.payload;
        active.pausedRemaining = remaining > 0 ? remaining : null;
        active.restUntil = null;
      }
    },
    resumeRest(state, action: PayloadAction<number>) {
      const active = state.active;
      if (active?.pausedRemaining != null) {
        active.restUntil = action.payload + active.pausedRemaining;
        active.pausedRemaining = null;
      }
    },
    endRest(state) {
      if (state.active) {
        state.active.restUntil = null;
        state.active.pausedRemaining = null;
      }
    },
    finishWorkout(state, action: PayloadAction<string>) {
      if (state.active?.id === action.payload) state.active = null;
    },
    addExercise(state, action: PayloadAction<Exercise>) {
      if (!state.exercises.some((exercise) => exercise.id === action.payload.id)) {
        state.exercises.push({ ...action.payload, sets: 3, reps: 10, restSeconds: 60, nextRestSeconds: 90 });
      }
    },
    removeExercise(state, action: PayloadAction<number>) {
      state.exercises = state.exercises.filter((exercise) => exercise.id !== action.payload);
    },
    changeValue(state, action: PayloadAction<{ id: number; field: 'sets' | 'reps' | 'restSeconds' | 'nextRestSeconds'; delta: number }>) {
      const exercise = state.exercises.find((item) => item.id === action.payload.id);
      if (exercise) {
        const { field, delta } = action.payload;
        const rest = field === 'restSeconds' || field === 'nextRestSeconds';
        const value = exercise[field] + delta * (rest ? 15 : 1);
        exercise[field] = Math.min(rest ? 600 : 100, Math.max(rest ? 0 : 1, value));
      }
    },
  },
});
export const { resetWorkout, addExercise, removeExercise, changeValue, startWorkout, completeSet, pauseRest, resumeRest, endRest, finishWorkout } = workoutSlice.actions;
export default workoutSlice.reducer;
