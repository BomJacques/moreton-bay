// The six fixed views, plus two for judging terrain. Same place, time and tide every run.
export interface View { name: string; at: [number, number]; to: [number, number]; eye: number; pitch: number; time: string; fov?: number; water?: boolean; depth?: number }
export const VIEWS: View[] = [
  { name: 'Redcliffe shoreline', at: [153.1171, -27.2293], to: [153.1168, -27.2205], eye: 4, pitch: -4, time: '2026-12-28T15:30' },
  { name: 'Mid-bay', at: [153.262, -27.2], to: [153.39, -27.17], eye: 2.5, pitch: 0, time: '2026-12-28T15:30' },
  { name: 'Backlit crest', at: [153.352, -27.183], to: [153.13, -27.225], eye: 1.2, pitch: -1, time: '2026-12-28T17:45' },
  { name: 'Shallow sand near Tangalooma', at: [153.3679, -27.1668], to: [153.36855, -27.1638], eye: 2.6, pitch: -9, time: '2026-12-28T11:00' },
  { name: 'Spray close-up', at: [153.33, -27.187], to: [153.372, -27.178], eye: 1, pitch: -8, time: '2026-12-28T15:30', fov: 35 },
  { name: 'Underwater', at: [153.3679, -27.1668], to: [153.36855, -27.1638], eye: 0, pitch: -6, time: '2026-12-28T12:00', depth: 1.4 },
  { name: 'Aerial', at: [153.24, -27.33], to: [153.31, -27.12], eye: 9000, pitch: -30, time: '2026-12-28T10:00' },
  { name: 'Drained bay', at: [153.36, -27.235], to: [153.3, -27.1], eye: 1800, pitch: -16, time: '2026-12-28T15:30', water: false },
  { name: 'Tangalooma beach and forest', at: [153.3669, -27.1712], to: [153.3725, -27.1712], eye: 4, pitch: 3, time: '2026-12-28T15:30' },
  { name: 'Scarborough harbour', at: [153.1040, -27.1912], to: [153.1078, -27.1942], eye: 9, pitch: -6, time: '2026-12-28T15:30' },
  { name: 'Under the trees', at: [153.3850, -27.1730], to: [153.3750, -27.1720], eye: 1.7, pitch: 4, time: '2026-12-28T14:30' },
]
