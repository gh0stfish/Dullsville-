// The paper town map (chapter 1 onwards): which places are named on it, and
// where on the map an objective sends you.
//
// The picture is assets/ui/town_map_paper.png, drawn from the town map by
// tools/art/townPaperMap.mjs. Each place below is a point named
// "place_<id>" in assets/maps/town.json (set in tools/art/townMap.mjs), so the
// names always sit on the right buildings.
//
// label: the name written on the map
// side:  where the name goes from the place: 'above', 'below', 'left', 'right'
//        or 'on' (centred on it)

// How the town is printed on the paper (keep in step with tools/art/townPaperMap.mjs).
export const PAPER_MAP = { scale: 1.5, margin: 10, tileSize: 16 };

export const TOWN_LANDMARKS = [
  { id: 'station', label: 'Station', side: 'below' },
  { id: 'diner', label: 'Diner', side: 'left' },
  { id: 'town_hall', label: 'Town Hall', side: 'right' },
  { id: 'square', label: 'Town Square', side: 'below' },
  { id: 'church', label: 'Church', side: 'right' },
  { id: 'sheriff', label: 'Sheriff', side: 'left' },
  { id: 'school', label: 'School', side: 'right' },
  { id: 'park', label: 'Park', side: 'on' },
  { id: 'river', label: 'River', side: 'on' },
  { id: 'gas_station', label: 'Gas', side: 'left' },
  { id: 'motel', label: 'Motel', side: 'right' },
];

// Objectives that send you somewhere in town: the place gets circled on the map.
export const OBJECTIVE_DESTINATIONS = {
  ch1_go_to_motel: 'motel',
  ch1_go_to_room: 'motel',
  ch1_return_motel: 'motel',      // after the tour, and after the stranger
  ch1_go_police: 'sheriff',       // sequence 3: the police station is in the sheriff's office
};

// Town map pixels -> paper pixels (from the top-left corner of the paper).
export function toPaper(x, y) {
  const { scale, margin, tileSize } = PAPER_MAP;
  return { x: margin + (x / tileSize) * scale, y: margin + (y / tileSize) * scale };
}
