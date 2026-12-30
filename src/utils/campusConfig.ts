import type { ComplaintCategory } from '../types';

export type CampusZone = 'Admin' | 'Academic' | 'Hostel' | 'Utility' | 'Outdoor';

export interface CampusLocationPreset {
  slug: string;
  name: string;
  shortLabel: string;
  zone: CampusZone;
  defaultCategory: ComplaintCategory;
  lat: number;
  lng: number;
  floorHint: string;
}

/**
 * Official institution details & map coordinates for
 * VTU Regional Campus Kalaburagi (Centre for PG Studies / Regional Office).
 */
export const CAMPUS_INFO = {
  name: 'VTU Regional Campus Kalaburagi',
  shortName: 'VTU Kalaburagi',
  fullTitle: 'Visvesvaraya Technological University — Regional Campus Kalaburagi',
  address:
    '208, Shabad Nagar Rd, Prashant Nagar, Tilak Nagar, Rajapur, Kalaburagi, Karnataka 585105',
  landmark: 'Beside the New RTO Office on Kusnoor Road (near Ring Rd, Rajapur)',
  officeHours: 'Monday–Saturday, 10:00 AM – 5:30 PM',
  phones: ['08472-245615', '08472-256156'] as const,
  emails: {
    regionalOffice: 'rdkalaburagi@vtu.ac.in',
    alternate: 'vtugulbarga@vtu.ac.in',
  },
  googleMapsUrl:
    'https://www.google.com/maps/search/?api=1&query=VTU+Regional+Campus+Kalaburagi+208+Shabad+Nagar+Rd+585105',
  // Centered on Kusnoor Rd / Ring Rd / Rajapur area of Kalaburagi
  center: {
    lat: 17.3298,
    lng: 76.8515,
  },
  defaultZoom: 17,
} as const;

export const CAMPUS_LOCATIONS: CampusLocationPreset[] = [
  {
    slug: 'regional-office',
    name: 'Main Regional Office & Admin Block',
    shortLabel: 'Admin Block',
    zone: 'Admin',
    defaultCategory: 'damaged_equipment',
    lat: 17.3298,
    lng: 76.8515,
    floorHint: 'Ground & First Floor',
  },
  {
    slug: 'pg-academic-block',
    name: 'PG Studies Academic Block',
    shortLabel: 'PG Block',
    zone: 'Academic',
    defaultCategory: 'damaged_equipment',
    lat: 17.3304,
    lng: 76.8519,
    floorHint: 'Lecture Halls 101–208',
  },
  {
    slug: 'central-library',
    name: 'Central Library & Reading Hall',
    shortLabel: 'Library',
    zone: 'Academic',
    defaultCategory: 'damaged_equipment',
    lat: 17.3301,
    lng: 76.8524,
    floorHint: 'Reading Area & Digital Section',
  },
  {
    slug: 'cs-lab-wing',
    name: 'Computer Science & Research Lab Wing',
    shortLabel: 'CS Lab Wing',
    zone: 'Academic',
    defaultCategory: 'damaged_equipment',
    lat: 17.3308,
    lng: 76.8512,
    floorHint: 'Labs 1–4 & Server Room',
  },
  {
    slug: 'seminar-auditorium',
    name: 'Seminar Hall & Auditorium',
    shortLabel: 'Seminar Hall',
    zone: 'Academic',
    defaultCategory: 'damaged_equipment',
    lat: 17.3295,
    lng: 76.8523,
    floorHint: 'Main Stage & Seating',
  },
  {
    slug: 'student-hostel',
    name: 'Student Hostel Complex',
    shortLabel: 'Hostel',
    zone: 'Hostel',
    defaultCategory: 'water_leakage',
    lat: 17.3311,
    lng: 76.8526,
    floorHint: 'Corridors, Water Coolers & Rooms',
  },
  {
    slug: 'campus-canteen',
    name: 'Campus Canteen & Plaza',
    shortLabel: 'Canteen',
    zone: 'Utility',
    defaultCategory: 'garbage',
    lat: 17.3293,
    lng: 76.8518,
    floorHint: 'Waste Bins & Dining Area',
  },
  {
    slug: 'washrooms-utility',
    name: 'Washrooms & Drinking Water Block',
    shortLabel: 'Washrooms',
    zone: 'Utility',
    defaultCategory: 'water_leakage',
    lat: 17.3302,
    lng: 76.8509,
    floorHint: 'Plumbing & Sanitation',
  },
  {
    slug: 'main-gate-ring-rd',
    name: 'Main Entrance Gate (Ring Rd / Kusnoor Rd)',
    shortLabel: 'Main Gate',
    zone: 'Outdoor',
    defaultCategory: 'pothole',
    lat: 17.3289,
    lng: 76.8511,
    floorHint: 'Security Gate & Approach Lane',
  },
  {
    slug: 'parking-approach-road',
    name: 'Parking Area & Shabad Nagar Approach Road',
    shortLabel: 'Parking & Road',
    zone: 'Outdoor',
    defaultCategory: 'pothole',
    lat: 17.3292,
    lng: 76.8506,
    floorHint: 'Two-Wheeler & Four-Wheeler Bay',
  },
];

export function findCampusLocationPreset(nameOrSlug: string): CampusLocationPreset | undefined {
  const norm = nameOrSlug.trim().toLowerCase();
  return CAMPUS_LOCATIONS.find(
    (loc) => loc.slug.toLowerCase() === norm || loc.name.toLowerCase() === norm
  );
}

export function buildQrReportUrl(params: {
  origin: string;
  location: string;
  category?: ComplaintCategory;
  lat?: number;
  lng?: number;
}): string {
  const search = new URLSearchParams();
  search.set('location', params.location);
  if (params.category) search.set('category', params.category);
  if (typeof params.lat === 'number' && Number.isFinite(params.lat)) {
    search.set('lat', params.lat.toFixed(6));
  }
  if (typeof params.lng === 'number' && Number.isFinite(params.lng)) {
    search.set('lng', params.lng.toFixed(6));
  }
  return `${params.origin}/student/report?${search.toString()}`;
}
