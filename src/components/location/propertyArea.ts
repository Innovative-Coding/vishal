export const PROPERTY_AREA_POLYGON: readonly (readonly [number, number])[] = [
  [30.55, 78.25],
  [30.55, 79.12],
  [30.3, 79.2],
  [30.05, 79.03],
  [29.95, 78.7],
  [30.05, 78.35],
  [30.25, 78.25],
];

export const PROPERTY_AREA_BOUNDS = {
  north: 30.55,
  south: 29.95,
  east: 79.2,
  west: 78.25,
};

export const PROPERTY_AREA_CENTER = { latitude: 30.25, longitude: 78.72 };

export const isWithinPropertyArea = (latitude: number, longitude: number) => {
  let isInside = false;

  for (
    let index = 0, previousIndex = PROPERTY_AREA_POLYGON.length - 1;
    index < PROPERTY_AREA_POLYGON.length;
    previousIndex = index, index += 1
  ) {
    const [currentLatitude, currentLongitude] = PROPERTY_AREA_POLYGON[index];
    const [previousLatitude, previousLongitude] = PROPERTY_AREA_POLYGON[previousIndex];
    const crossProduct = (longitude - currentLongitude) * (previousLatitude - currentLatitude)
      - (latitude - currentLatitude) * (previousLongitude - currentLongitude);
    const isOnBoundary = Math.abs(crossProduct) < 1e-8
      && longitude >= Math.min(currentLongitude, previousLongitude) - 1e-8
      && longitude <= Math.max(currentLongitude, previousLongitude) + 1e-8
      && latitude >= Math.min(currentLatitude, previousLatitude) - 1e-8
      && latitude <= Math.max(currentLatitude, previousLatitude) + 1e-8;

    if (isOnBoundary) return true;

    const crossesLatitude = (currentLatitude > latitude) !== (previousLatitude > latitude);
    if (crossesLatitude) {
      const crossingLongitude = ((previousLongitude - currentLongitude) * (latitude - currentLatitude))
        / (previousLatitude - currentLatitude) + currentLongitude;
      if (longitude < crossingLongitude) isInside = !isInside;
    }
  }

  return isInside;
};
