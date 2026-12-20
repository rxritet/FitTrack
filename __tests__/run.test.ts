jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import { distanceBetween, validCoordinates } from '../src/services/runStorage';

describe('Расстояние пробежки', () => {
  test('рассчитывает расстояние для маршрута с поворотом по отдельным участкам', () => {
    const start = { latitude: 0, longitude: 0 };
    const turn = { latitude: 0, longitude: 0.001 };
    const finish = { latitude: 0.001, longitude: 0.001 };
    const routeDistance = distanceBetween(start, turn) + distanceBetween(turn, finish);

    expect(routeDistance).toBeCloseTo(222.39, 1);
    expect(routeDistance).toBeGreaterThan(distanceBetween(start, finish));
  });

  test('одинаковые координаты дают нулевую дистанцию', () => {
    const point = { latitude: 43.2389, longitude: 76.8897 };
    expect(distanceBetween(point, point)).toBe(0);
  });
});

test('для расчёта дистанции подходят только конечные координаты в допустимом диапазоне', () => {
  expect(validCoordinates({ latitude: 90, longitude: -180 })).toBe(true);
  expect(validCoordinates({ latitude: NaN, longitude: 0 })).toBe(false);
  expect(validCoordinates({ latitude: 91, longitude: 0 })).toBe(false);
  expect(validCoordinates({ latitude: 0, longitude: -181 })).toBe(false);
});
