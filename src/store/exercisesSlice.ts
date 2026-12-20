import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { fetchExercises } from '../services/exercises';
import type { Exercise } from '../types/exercise';

type State = {
  items: Exercise[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  offset: number;
  requestedOffset: number;
  category: number | null;
  requestedCategory: number | null;
  requestId: string | null;
  hasNext: boolean;
};
const initialState: State = { items: [], status: 'idle', error: null, offset: 0, requestedOffset: 0, category: null, requestedCategory: null, requestId: null, hasNext: false };

export const loadExercises = createAsyncThunk('exercises/load', async ({ offset, category }: { offset: number; category: number | null }) => {
  const result = await fetchExercises(offset, category);
  return { ...result, offset, category };
});

const exercisesSlice = createSlice({
  name: 'exercises',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(loadExercises.pending, (state, action) => {
      state.status = 'loading';
      state.error = null;
      state.requestedOffset = action.meta.arg.offset;
      state.requestedCategory = action.meta.arg.category;
      state.requestId = action.meta.requestId;
    });
    builder.addCase(loadExercises.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.status = 'succeeded';
      state.items = action.payload.items;
      state.offset = action.payload.offset;
      state.category = action.payload.category;
      state.requestId = null;
      state.hasNext = action.payload.hasNext;
    });
    builder.addCase(loadExercises.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return;
      state.requestId = null;
      state.status = 'failed';
      state.error = 'Не удалось загрузить упражнения. Проверьте интернет и повторите попытку.';
    });
  },
});
export default exercisesSlice.reducer;
