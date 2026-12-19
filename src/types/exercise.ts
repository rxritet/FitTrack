export type Exercise = {
  id: number;
  name: string;
  category: string;
};

export type PlannedExercise = Exercise & {
  sets: number;
  reps: number;
  restSeconds: number;
  nextRestSeconds: number;
};
