import { z } from 'zod';

// A rough box around Cambodia. It lets in a little of the neighbouring countries.
export const CAMBODIA_BOUNDS = { south: 9.9, north: 14.7, west: 102.3, east: 107.7 };

const NO_PIN = 'Put a pin on the map, or use your location';
const OUTSIDE = 'Choose a place in Cambodia';

/** The two fields of a place, for any form that asks for one. */
export const locationFields = {
  latitude: z
    .number(NO_PIN)
    .min(CAMBODIA_BOUNDS.south, OUTSIDE)
    .max(CAMBODIA_BOUNDS.north, OUTSIDE),
  longitude: z.number(NO_PIN).min(CAMBODIA_BOUNDS.west, OUTSIDE).max(CAMBODIA_BOUNDS.east, OUTSIDE),
};
