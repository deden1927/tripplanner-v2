import type { PublicScenario } from '../core/packages/shared-contracts/src/index.js';

const optionCodes = [
  'out-day',
  'out-night',
  'return-day',
  'return-night',
  'lift',
  'ground',
  'stairs',
  'small',
  'museum',
  'premium',
  'meal1-safe',
  'meal1-peanut',
  'meal2-safe',
  'meal2-peanut',
  'trip-fee',
  'hotel-fee',
] as const;

const catalogNames = {
  S1: [
    'Aruna Express',
    'Lintas Nusa',
    'Pesisir Raya',
    'Sagara Express',
    'Hotel Arunika',
    'Wisma Cendana',
    'Hotel Tanjung Sari',
    'Wisma Angsana',
    'Museum Pusaka',
    'Tur Teluk Sagara',
    'Nasi Ayam Kemangi',
    'Nasi Bakar Rempah',
    'Sup Ayam dan Nasi',
    'Nasi Uduk Nusantara',
  ],
  S2: [
    'Bintang Lintas',
    'Sembada Trans',
    'Mawar Express',
    'Rute Nirmala',
    'Hotel Nirmala',
    'Wisma Kenanga',
    'Hotel Melati',
    'Wisma Purnama',
    'Museum Rupa',
    'Tur Kampung Batik',
    'Nasi Dori dan Sayur',
    'Ayam Panggang Rempah',
    'Soto Ayam',
    'Lontong Bumbu Rempah',
  ],
  S3: [
    'Cakrawala Express',
    'Jalur Samudra',
    'Langkah Raya',
    'Marga Lintas',
    'Hotel Cemara',
    'Wisma Meranti',
    'Hotel Bukit Sari',
    'Wisma Rembulan',
    'Museum Cakrawala',
    'Tur Kebun Rempah',
    'Nasi Ikan Kukus',
    'Mie Goreng Jawa',
    'Bubur Ayam',
    'Nasi Kerabu',
  ],
  X: [
    'Lintas Pelangi',
    'Tunas Express',
    'Swara Raya',
    'Rute Kencana',
    'Hotel Kencana',
    'Wisma Dahlia',
    'Hotel Seroja',
    'Wisma Rinjani',
    'Museum Seroja',
    'Tur Tepian Sungai',
    'Nasi Ayam Serai',
    'Mie Bumbu Rempah',
    'Sup Bening dan Nasi',
    'Nasi Sayur Nusantara',
  ],
  Y: [
    'Lintas Awan',
    'Satria Express',
    'Rute Wahana',
    'Jelajah Raya',
    'Hotel Seruni',
    'Wisma Kasturi',
    'Hotel Wahana',
    'Wisma Cemara',
    'Museum Bahari',
    'Tur Desa Pesisir',
    'Nasi Pepes Ikan',
    'Nasi Ayam Bumbu',
    'Sop Ayam dan Nasi',
    'Lontong Sayur',
  ],
} satisfies Record<PublicScenario['scenario_id'], readonly string[]>;

// Presentation only. IDs, catalog snapshots, and all facts still come from the pinned scenario.
export function displayCatalog(scenario: PublicScenario): PublicScenario {
  const names = [
    ...catalogNames[scenario.scenario_id],
    'Biaya perjalanan wajib',
    'Biaya layanan penginapan wajib',
  ];
  const labels = new Map(
    optionCodes.map((code, i) => [`${scenario.scenario_id.toLowerCase()}-${code}`, names[i]!]),
  );
  const display = <T extends { id: string; label: string }>(options: T[]) =>
    options.map((option) => ({ ...option, label: labels.get(option.id) ?? option.label }));
  const { catalog } = scenario;
  return {
    ...scenario,
    catalog: {
      ...catalog,
      transport: display(catalog.transport),
      accommodations: display(catalog.accommodations),
      activities: display(catalog.activities),
      meals: display(catalog.meals),
      mandatory_fees: display(catalog.mandatory_fees),
    },
  };
}
