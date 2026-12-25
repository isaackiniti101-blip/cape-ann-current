export type Place = [string, number, number];
export type Area = {
  point: Place;
  report: string;
  note: string;
  kind: string;
  // Coordinates of a regional open-water model cell, separate from the site marker.
  reference: [number, number];
  tide: "8441551" | "8441841" | "8441571";
};
const north = {
  reference: [-70.54167, 42.70833] as [number, number],
  tide: "8441551" as const,
};
const east = { ...north, reference: [-70.54167, 42.625] as [number, number] };
const south = {
  reference: [-70.70833, 42.54167] as [number, number],
  tide: "8441841" as const,
};
const westShore = "13902-wed-lunch-paddle-81121-pavilion-beach-gloucester";
const longSwell =
  "13954-wed-lunch-paddle-982021-lanes-cove-andrews-point-hurricane-larry";
const backShore = "13340-wed-lunch-paddle-15-992020-cape-ann";
export const areas: Area[] = [
  {
    ...north,
    point: ["Lane’s Cove", -70.6606, 42.6812],
    tide: "8441571",
    kind: "Pour-overs",
    report: "14254-wed-lunch-paddle-52522-lanes-cove-rockport",
    note: "On the return from Rockport, paddlers found water spilling over seaweed-covered rocks near low tide.",
  },
  {
    ...north,
    point: ["Folly Cove", -70.6412, 42.6904],
    kind: "Rock gardens",
    report: longSwell,
    note: "On a high tide, long-period swell pushed through the slots and over the ledges between Folly Cove and Lane’s Cove.",
  },
  {
    ...north,
    point: ["Halibut Point", -70.6287, 42.693],
    kind: "Ledges",
    report: "14117-gloucester-paddles-in-wind",
    note: "One paddler described working through slots and ledges in the wind shadow of the point, then encountering strong gusts on the return.",
  },
  {
    ...north,
    point: ["Andrews Point", -70.619, 42.6885],
    kind: "Rock gardens",
    report: "13910-wed-lunch-paddle-8182021andrews-point-and-folly-cove",
    note: "A group explored the granite shoreline from Lane’s Cove and found rock play on the low-water return.",
  },
  {
    ...east,
    point: ["Straitsmouth Island", -70.5947, 42.66],
    kind: "Rock play",
    report: "15483-wlp-granite-pier-rockport-friday-aug-2-2024",
    note: "Paddlers crossing Sandy Bay found waves among the rocks between Gap Head and Straitsmouth Island.",
  },
  {
    ...east,
    point: ["Good Harbor Beach", -70.63, 42.6186],
    kind: "Kayak surfing",
    report: backShore,
    note: "On one trip, paddlers caught waves here an hour after low tide before stopping at Salt Island.",
  },
  {
    ...east,
    point: ["Back Shore", -70.634, 42.601],
    tide: "8441841",
    kind: "Rock gardens",
    report: backShore,
    note: "Between Dog Bar and Good Harbor Beach, the group saw larger sets suddenly change the water around the rocks.",
  },
  {
    ...south,
    point: ["Norman’s Woe", -70.6988, 42.5758],
    kind: "Ledge breaks",
    report: westShore,
    note: "The group encountered active waves over the ledges outside the headland on the way to Kettle Island.",
  },
  {
    ...south,
    point: ["Rafe’s Chasm", -70.7013, 42.5759],
    kind: "Rock passage",
    report: westShore,
    note: "Paddlers reported quiet water inside the chasm on one outing despite wave action on nearby ledges.",
  },
  {
    ...south,
    point: ["Magnolia Point", -70.712, 42.5715],
    kind: "Ledges",
    report: westShore,
    note: "Paddlers found active waves on the outer ledges even with a light southerly breeze.",
  },
];
export function areaFor([, x, y]: Place) {
  return areas.find(({ point }) => point[1] === x && point[2] === y);
}
export const reportURL = (area: Area) =>
  "https://www.nspn.org/forums/topic/" + area.report + "/";
