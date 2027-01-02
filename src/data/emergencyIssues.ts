export type EmergencyIssueId =
  | 'car-not-starting'
  | 'battery-problem'
  | 'tyre-puncture'
  | 'engine-problem'
  | 'accident-towing'
  | 'other-mechanical';

export interface EmergencyIssueOption {
  id: EmergencyIssueId;
  label: string;
  description: string;
  /** Tailored search phrase sent to Google Places (New) for this breakdown issue. */
  placesQuery: string;
  /** Keywords used to match/prioritize registered garages in PostgreSQL/fallback. */
  matchKeywords: string[];
}

export const EMERGENCY_ISSUES: EmergencyIssueOption[] = [
  {
    id: 'car-not-starting',
    label: 'Car Not Starting',
    description: 'Ignition, starter motor, fuel, or no-crank breakdown help',
    placesQuery: 'car breakdown mechanic not starting starter repair',
    matchKeywords: ['start', 'starter', 'ignition', 'battery', 'electrical', 'breakdown', 'roadside'],
  },
  {
    id: 'battery-problem',
    label: 'Battery Problem',
    description: 'Jump-start, dead battery replacement, or alternator check',
    placesQuery: 'car battery shop jump start auto electrical service',
    matchKeywords: ['battery', 'jump', 'alternator', 'electrical', 'wiring'],
  },
  {
    id: 'tyre-puncture',
    label: 'Tyre Puncture',
    description: 'Flat tyre repair, tubeless plug, wheel change, or air refill',
    placesQuery: 'tyre puncture repair shop wheel service',
    matchKeywords: ['tyre', 'tire', 'puncture', 'wheel', 'tube'],
  },
  {
    id: 'engine-problem',
    label: 'Engine Problem',
    description: 'Overheating, smoke, oil leak, check-engine light, or stalling',
    placesQuery: 'car engine repair mechanic radiator workshop',
    matchKeywords: ['engine', 'radiator', 'cool', 'oil', 'obd', 'diesel', 'diagnostic', 'stall'],
  },
  {
    id: 'accident-towing',
    label: 'Accident / Towing Required',
    description: 'Flatbed towing, crane recovery, or emergency roadside rescue',
    placesQuery: 'car towing service breakdown recovery crane',
    matchKeywords: ['tow', 'towing', 'accident', 'recovery', 'crane', 'roadside'],
  },
  {
    id: 'other-mechanical',
    label: 'Other Mechanical Issue',
    description: 'Brakes, clutch, suspension, chain, AC, or general repair',
    placesQuery: 'auto repair garage mechanic workshop',
    matchKeywords: ['brake', 'clutch', 'suspension', 'chain', 'ac', 'general', 'repair', 'service'],
  },
];

export function getEmergencyIssueById(
  id: EmergencyIssueId | null | undefined
): EmergencyIssueOption | undefined {
  if (!id) return undefined;
  return EMERGENCY_ISSUES.find((item) => item.id === id);
}
