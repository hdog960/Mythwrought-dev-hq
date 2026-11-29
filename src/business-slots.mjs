// Reviewed Business scheduler audit, not authenticated publisher enrollment.
// Slot IDs identify permanent automation capacity, never a game assignment.
export const businessRosterSource='https://github.com/hdog960/Mythwrought-dev-hq/issues/7#issuecomment-7251138079';
export const businessObservedAt='2026-11-29T05:14:45Z';
export const businessSlots=Object.freeze([
  {
    "id": "business-slot-00",
    "minute": 0,
    "legacyLane": "water-engine",
    "lastRole": "Water A",
    "polish": null,
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-06",
    "minute": 6,
    "legacyLane": "lava-physics",
    "lastRole": "Lava A",
    "polish": null,
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-12",
    "minute": 12,
    "legacyLane": "acid-physics",
    "lastRole": "SOUND DEV",
    "polish": "sound",
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-18",
    "minute": 18,
    "legacyLane": "amber-sap-physics",
    "lastRole": "Amber Sap A",
    "polish": null,
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-24",
    "minute": 24,
    "legacyLane": "liquid-resonance-physics",
    "lastRole": "PARTICLE DEV",
    "polish": "particle",
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-30",
    "minute": 30,
    "legacyLane": "water-world",
    "lastRole": "SKY DEV",
    "polish": "sky",
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-36",
    "minute": 36,
    "legacyLane": "lava-world",
    "lastRole": "CAMERA DEV",
    "polish": "camera",
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-42",
    "minute": 42,
    "legacyLane": "acid-world",
    "lastRole": "PHOTO DEV",
    "polish": "photo",
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-48",
    "minute": 48,
    "legacyLane": "amber-sap-world",
    "lastRole": "Amber Sap B",
    "polish": null,
    "paused": true,
    "assignment": null
  },
  {
    "id": "business-slot-54",
    "minute": 54,
    "legacyLane": "liquid-resonance-world",
    "lastRole": "AMBIENCE DEV",
    "polish": "ambience",
    "paused": true,
    "assignment": null
  }
].map(Object.freeze));
export const slotIds=Object.freeze(businessSlots.map(x=>x.id));
export const historicalLaneIds=Object.freeze(businessSlots.map(x=>x.legacyLane));
export function slotForLane(lane){return businessSlots.find(x=>x.id===lane||x.legacyLane===lane)?.id??null;}
