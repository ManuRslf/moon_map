/**
 * NOAA's official WMM2025 test values (field 11, declination, rounded to 0.01°).
 * Source: https://www.ncei.noaa.gov/sites/default/files/2025-02/WMM2025_TEST_VALUES.txt
 * (SHA-256 ae289c94e2200e4deeae2dfdedf543a8a0e93096512b30d6a754199731f570d0), downloaded 2026-12-21.
 */
export const WMM2025_TEST_VALUES = [
  { year: 2025.0, heightKm: 0.0, latitude: 80.0, longitude: 0.0, declinationDeg: 1.28 },
  { year: 2025.0, heightKm: 0.0, latitude: 0.0, longitude: 120.0, declinationDeg: -0.16 },
  { year: 2025.0, heightKm: 0.0, latitude: -80.0, longitude: 240.0, declinationDeg: 68.78 },
  { year: 2025.0, heightKm: 100.0, latitude: 80.0, longitude: 0.0, declinationDeg: 0.85 },
  { year: 2025.0, heightKm: 100.0, latitude: 0.0, longitude: 120.0, declinationDeg: -0.15 },
  { year: 2025.0, heightKm: 100.0, latitude: -80.0, longitude: 240.0, declinationDeg: 68.21 },
  { year: 2027.5, heightKm: 0.0, latitude: 80.0, longitude: 0.0, declinationDeg: 2.59 },
  { year: 2027.5, heightKm: 0.0, latitude: 0.0, longitude: 120.0, declinationDeg: -0.24 },
  { year: 2027.5, heightKm: 0.0, latitude: -80.0, longitude: 240.0, declinationDeg: 68.49 },
  { year: 2027.5, heightKm: 100.0, latitude: 80.0, longitude: 0.0, declinationDeg: 2.16 },
  { year: 2027.5, heightKm: 100.0, latitude: 0.0, longitude: 120.0, declinationDeg: -0.23 },
  { year: 2027.5, heightKm: 100.0, latitude: -80.0, longitude: 240.0, declinationDeg: 67.93 },
] as const;
