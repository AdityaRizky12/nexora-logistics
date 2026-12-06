export const REGION_GROUPS: { label: string; cities: string[] }[] = [
  {
    label: "Jawa & Jabodetabek",
    cities: [
      "Bandung",
      "Bekasi",
      "Bogor",
      "Depok",
      "Jakarta",
      "Malang",
      "Semarang",
      "Solo",
      "Surabaya",
      "Tangerang",
      "Yogyakarta",
    ],
  },
  {
    label: "Sumatra",
    cities: [
      "Banda Aceh",
      "Bandar Lampung",
      "Batam",
      "Jambi",
      "Medan",
      "Padang",
      "Palembang",
      "Pekanbaru",
    ],
  },
  {
    label: "Bali & Nusa Tenggara",
    cities: ["Denpasar", "Kupang", "Mataram"],
  },
  {
    label: "Kalimantan",
    cities: ["Balikpapan", "Banjarmasin", "Pontianak", "Samarinda"],
  },
  {
    label: "Sulawesi, Maluku & Papua",
    cities: ["Ambon", "Jayapura", "Kendari", "Makassar", "Manado", "Palu"],
  },
];

export function groupCities(availableCities: string[]) {
  const availableSet = new Set(availableCities);
  const assigned = new Set<string>();

  const groups = REGION_GROUPS.map((group) => {
    const matched = group.cities
      .filter((city) => availableSet.has(city))
      .sort((a, b) => a.localeCompare(b, "id"));
    for (const c of matched) {
      assigned.add(c);
    }
    return { label: group.label, cities: matched };
  }).filter((g) => g.cities.length > 0);

  const extra = availableCities
    .filter((city) => !assigned.has(city))
    .sort((a, b) => a.localeCompare(b, "id"));

  if (extra.length > 0) {
    groups.push({ label: "Kota Lainnya", cities: extra });
  }

  return groups;
}
