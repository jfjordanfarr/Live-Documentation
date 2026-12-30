/**
 * Public factory and type entry point for the 2D Local Map view, wrapping
 * `LocalViewController` behind the narrower `LocalViewApi` contract so callers
 * never depend on controller internals.
 */

import { LocalViewController } from "./controller";
import type { LocalViewApi, LocalViewOptions } from "./types";

/** Creates a Local Map view backed by a {@link LocalViewController}. */
export function createLocalView(options: LocalViewOptions): LocalViewApi {
  const controller = new LocalViewController(options);
  return {
    render: () => controller.render(),
    prepareArrival: () => controller.prepareArrival(),
    setMoment: (moment, changes, settle) => controller.setMoment(moment, changes, settle),
    settle: () => controller.settle(),
    isShown: () => controller.isShown(),
    show: () => controller.show(),
    setVisible: visible => controller.setVisible(visible),
    capturePinChange: (nodeId, symbol, nextSubjectId) => controller.capturePinChange(nodeId, symbol, nextSubjectId),
    captureDirectoryChange: directory => controller.captureDirectoryChange(directory),
    clearPathForExploration: () => controller.clearPathForExploration(),
    focusNode: (nodeId, symbol) => controller.focusNode(nodeId, symbol),
    focusDirectory: directory => controller.focusDirectory(directory),
    getSubjectAnchor: nodeId => controller.getSubjectAnchor(nodeId),
    placeSubjectAnchor: (nodeId, anchor) => controller.placeSubjectAnchor(nodeId, anchor),
    settleIntoFrame: options => controller.settleIntoFrame(options),
    standAbout: (nodeId, at) => controller.standAbout(nodeId, at),
    keepInspectionVisible: target => controller.keepInspectionVisible(target),
    drawConnections: () => controller.drawConnections(),
    refreshConnections: () => controller.refreshConnections(),
    highlightSelection: () => controller.highlightSelection(),
    zoomIn: () => controller.zoomIn(),
    zoomOut: () => controller.zoomOut(),
    resetZoom: () => controller.resetZoom(),
    comeNear: () => controller.comeNear(),
    fitWhole: () => controller.fitWhole(),
    captureHeldChange: () => controller.captureHeldChange(),
    arriveWithLines: directory => controller.arriveWithLines(directory),
    applyReads: () => controller.applyReads(),
    // Multi-hop API
    get localMapState() { return controller.localMapState; },
    // Path mode API
    setActivePath: (path) => controller.setActivePath(path),
    getActivePath: () => controller.getActivePath(),
    fitMapToPath: () => controller.fitMapToPath(),
    get arrangement() { return controller.arrangement; },
    panBy: (dx, dy) => controller.panBy(dx, dy),
    walk: (dx, dy) => controller.walk(dx, dy),
    zoomByFactor: factor => controller.zoomByFactor(factor),
    restand: () => controller.restand(),
    floorSeen: () => controller.floorSeen(),
    standAt: standing => controller.standAt(standing),
    letGo: () => controller.letGo(),
    lightEnd: end => controller.lightEnd(end),
    spotOf: (file, symbol) => controller.spotOf(file, symbol),
    keepPlace: (file, symbol) => controller.keepPlace(file, symbol),
    hop: (end, back) => controller.hop(end, back),
    followed: subject => controller.followed(subject),
    showsAll: part => controller.showsAll(part),
    toggleAll: part => controller.toggleAll(part),
    goToPart: part => controller.goToPart(part),
    heightOf: file => controller.heightOf(file),
    aboutOf: (node, symbol) => controller.aboutOf(node, symbol),
    readNode: (node, symbol) => controller.readNode(node, symbol),
    buttonOf: (file, symbol) => controller.buttonOf(file, symbol),
    dispose: () => controller.dispose()
  };
}

export type { LocalViewApi, LocalViewOptions } from "./types";
