/** Inserted inside the study's Explorer by build.mts. Use the same drawn openings for the glass and More. */
const outside = (candidates) => [
  ...new Map(candidates.filter((d) => d.drawn).map((d) => [d.doorKey, d])).values(),
];
function chooseOutside(doors, point) {
  if (doors.length === 1) {
    exitToWorldMapFn(doors[0]);
    return;
  }
  itemMenu.show(
    point,
    doors.map((d) => ({
      label: d.doorName,
      detail: d.pieceName,
      run: () => exitToWorldMapFn(d),
    })),
    undefined,
    "World Map",
  );
}
function openingsFor(node, symbol, anchor) {
  if (shownMoment) return [];
  const candidates = worldMapView.doors.filter((d) => d.filePath === node.id);
  const one = symbol && selectedWindowDoor(candidates, files, { nodeId: node.id, symbol });
  const doors = symbol ? (one ? [one] : []) : outside(candidates);
  if (!doors.length) return [];
  return [
    {
      label: "World Map",
      detail: doors.length === 1 ? doors[0].doorName : doors.length + " openings",
      run: () => chooseOutside(doors, anchor),
    },
  ];
}
window.day.entries = () => (shownMoment ? [] : worldMapView.doors);
window.day.through = chooseOutside;
