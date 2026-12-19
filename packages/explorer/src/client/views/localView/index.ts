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
    tryRefreshReading: () => controller.tryRefreshReading(),
    isShown: () => controller.isShown(),
    show: () => controller.show(),
    setVisible: visible => controller.setVisible(visible),
    capturePinChange: (nodeId, symbol, nextSubjectId, closeExpansion) => controller.capturePinChange(nodeId, symbol, nextSubjectId, closeExpansion),
    captureDirectoryChange: directory => controller.captureDirectoryChange(directory),
    captureReadingChange: (nodeId, symbol, control) => controller.captureReadingChange(nodeId, symbol, control),
    clearPathForExploration: () => controller.clearPathForExploration(),
    focusNode: (nodeId, symbol) => controller.focusNode(nodeId, symbol),
    focusDirectory: directory => controller.focusDirectory(directory),
    getSubjectAnchor: nodeId => controller.getSubjectAnchor(nodeId),
    placeSubjectAnchor: (nodeId, anchor) => controller.placeSubjectAnchor(nodeId, anchor),
    placeReturnedSubject: (nodeId, anchor) => controller.placeReturnedSubject(nodeId, anchor),
    settleIntoFrame: options => controller.settleIntoFrame(options),
    keepInspectionVisible: target => controller.keepInspectionVisible(target),
    drawConnections: () => controller.drawConnections(),
    refreshConnections: () => controller.refreshConnections(),
    highlightSelection: () => controller.highlightSelection(),
    zoomIn: () => controller.zoomIn(),
    zoomOut: () => controller.zoomOut(),
    resetZoom: () => controller.resetZoom(),
    fitWhole: source => controller.fitWhole(source),
    isWholeFitted: () => controller.isWholeFitted(),
    arriveWithLines: target => controller.arriveWithLines(target),
    applyReads: () => controller.applyReads(),
    isFollowing: () => controller.isFollowing(),
    framingLeftOut: () => controller.framingLeftOut(),
    // Multi-hop API
    get localMapState() { return controller.localMapState; },
    // Path mode API
    setActivePath: (path) => controller.setActivePath(path),
    getActivePath: () => controller.getActivePath(),
    fitMapToPath: () => controller.fitMapToPath(),
    getEffectiveLayout: () => controller.getEffectiveLayout(),
    getExplicitLayout: () => controller.getExplicitLayout(),
    setEffectiveLayout: layout => controller.setEffectiveLayout(layout),
    isRefiningFlow: () => controller.isRefiningFlow(),
    cancelFlowRefinement: () => controller.cancelFlowRefinement(),
    panBy: (dx, dy) => controller.panBy(dx, dy),
    zoomByFactor: factor => controller.zoomByFactor(factor),
    dispose: () => controller.dispose()
  };
}

export type { LocalViewApi, LocalViewOptions } from "./types";
