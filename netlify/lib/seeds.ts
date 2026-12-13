import type { Spot } from '../../shared/spots.ts'

// Details checked 13 Dec 2026 against each place's official page. No open/closed status is made up here.
const added = '2026-12-13T00:00:00.000Z'
export const SEEDS: Spot[] = [
  {
    id: 'evergreen-lake', name: 'Evergreen Lake', lat: 39.6318763, lng: -105.3270237,
    type: 'lake', size: 'large', free: 'no', fee: '$15 per person, ages 4 and under free', accessible: 'unknown', reservation: 'no',
    hours: 'Change with the ice. Hotline: 720-880-1391',
    notes: 'Skating rinks are run by Evergreen Park & Recreation District. Skate rental on site. Check the official page for opening day.',
    link: 'https://www.evergreenrecreation.com/public-ice-skating',
    source: 'community', createdAt: added, updatedAt: added, reports: [],
  },
  {
    id: 'georgetown-lake', name: 'Georgetown Lake', lat: 39.7269372, lng: -105.6918847,
    type: 'lake', size: 'large', free: 'unknown', fee: '', accessible: 'unknown', reservation: 'unknown', hours: '',
    notes: 'Shared with ice fishing, pond hockey and ice driving. Town of Georgetown: 303-569-2555.',
    link: 'https://www.townofgeorgetown.us/ice_driving.php',
    source: 'community', createdAt: added, updatedAt: added, reports: [],
  },
]
