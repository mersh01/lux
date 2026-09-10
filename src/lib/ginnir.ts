export const GINNIR = {
  lat: 7.14,
  lng: 40.711,
  address: "Ginnir, Oromia, Ethiopia",
};

export const GINNIR_HOTELS: Record<string, { lat: number; lng: number; address: string }> = {
  "Teacher's Lounge": { lat: 7.1422, lng: 40.7084, address: "Ginnir Market, Oromia, Ethiopia" },
  "Sew Sabi": { lat: 7.1381, lng: 40.7148, address: "Ginnir Center, Oromia, Ethiopia" },
  Central: { lat: 7.1458, lng: 40.7052, address: "Ginnir Main Road, Oromia, Ethiopia" },
  "Bole Garden Inn": { lat: 7.1356, lng: 40.7186, address: "Ginnir, Oromia, Ethiopia" },
};

export function ginnirPin(name?: string | null) {
  return (name && GINNIR_HOTELS[name]) || GINNIR;
}
