import { describe, expect, it } from "vitest";

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import { EMPTY_PIN_SET } from "../pin-state";
import { pictureScore, signalsOf, startOrder } from "./branch-restarts";
import { DEFAULT_SCENE_TUNING, layoutScene, planBranches } from "./branch-scene";
import { endpointKey, type CardRows } from "./branch-search";
import { exploreBranches, orderExploration } from "./branches";
import {
  createLayoutJobRunner,
  deserializeExploration,
  reconstructBranchGraph,
  serializeExploration,
  serveLayoutWorker,
  type LayoutWorkerIncoming,
  type LayoutWorkerRequest,
  type LayoutWorkerUpdate,
  type WorkerMessageScope
} from "./layout-worker";
import { createLayoutWorkerClient } from "./layout-worker-client";
import { NODE_HUB } from "./wire-gathering";

function node(id: string, dependencies: string[] = []): ExplorerNodePayload {
  const name = id.split("/").pop() ?? id;
  return {
    id,
    name,
    codePath: id,
    codeRelativePath: id,
    archetype: "implementation",
    dependencies: dependencies.map(target => ({
      targetId: target,
      label: target.split("/").pop() ?? target,
      raw: target,
      resolved: true,
      kind: "dependency"
    })),
    dependents: [],
    missingDependencies: [],
    publicSymbols: ["run", "helper"]
  };
}

function sampleGraph(): ExplorerGraphPayload {
  const nodes = [
    node("app/a.ts", ["app/c.ts", "app/d.ts"]),
    node("app/b.ts", ["app/c.ts"]),
    node("app/c.ts", ["app/e.ts"]),
    node("app/d.ts", ["app/e.ts"]),
    node("app/e.ts", []),
    node("lib/x.ts", ["app/a.ts", "app/b.ts"])
  ];
  const links = nodes.flatMap(n =>
    n.dependencies.map(dep => ({
      source: n.id,
      target: dep.targetId!,
      kind: "dependency" as const,
      sourceSymbol: "run",
      targetSymbol: "run"
    }))
  );
  return {
    nodes,
    links,
    directories: ["app", "lib"]
  } as unknown as ExplorerGraphPayload;
}

function buildRequest(jobId: number): LayoutWorkerRequest {
  const graph = sampleGraph();
  const explored = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, {
    symbolOrder: "layout",
    openDirectories: new Set(["app", "lib"]),
    directoryFlow: true
  });
  const firstBranches = orderExploration(explored, { sweeps: 4 });
  const plan = planBranches(firstBranches, DEFAULT_SCENE_TUNING.bandPadding);
  const natural = new Map<string, number>();
  const heights = new Map<string, number>();
  const rows = new Map<string, CardRows>();
  for (const id of plan.items.keys()) {
    natural.set(id, 220);
    heights.set(id, 140);
    rows.set(id, {
      header: 40,
      gap: 4,
      rows: [],
      internals: null,
      endpoints: new Map([
        [endpointKey("inbound", NODE_HUB), { row: null, offset: 20 }],
        [endpointKey("outbound", NODE_HUB), { row: null, offset: 20 }],
        [endpointKey("inbound", "run"), { row: null, offset: 20 }],
        [endpointKey("outbound", "run"), { row: null, offset: 20 }]
      ])
    });
  }
  const labelHeights = new Map<string, number>([["app", 32], ["lib", 32], ["", 0]]);
  const scene = layoutScene(
    plan,
    firstBranches,
    {
      widths: () => natural,
      measure: (_cw, lw) => ({
        heights,
        labelHeights: new Map([...lw.keys()].map(k => [k, 32])),
        pin: () => 20
      })
    },
    { ...DEFAULT_SCENE_TUNING, fromTop: true }
  );
  const costs = { crossing: 40, height: 1, width: 1, churn: 2, evenness: 1, levelness: 0, steps: 20 };
  const signals = signalsOf(firstBranches, scene, null);
  const score = pictureScore(signals, costs, 60, scene, firstBranches);
  const baseScore = pictureScore(signals, { ...costs, churn: 0 }, 60, scene, firstBranches);

  return {
    jobId,
    exploration: serializeExploration(explored),
    answers: { natural, heights, labelHeights },
    rows,
    sceneTuning: { ...DEFAULT_SCENE_TUNING, fromTop: true },
    costs,
    returnCost: 60,
    orderSweeps: 4,
    orderStarts: 4,
    orderSeed: null,
    previousTops: null,
    incumbent: {
      order: firstBranches.order,
      scene,
      startName: "ranked",
      score,
      baseScore
    },
    search: {
      from: 5,
      to: 8,
      patience: 4,
      leastGain: 0,
      alignmentEnabled: true
    }
  };
}

describe("layout-worker pure serialization and solver protocol", () => {
  it("round-trips Exploration without functions and reproduces exact orderExploration output", () => {
    const graph = sampleGraph();
    const explored = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, {
      symbolOrder: "layout",
      openDirectories: new Set(["app", "lib"]),
      directoryFlow: true
    });
    const serialized = serializeExploration(explored);
    // Must be structured-cloneable (no functions anywhere).
    const cloned = structuredClone(serialized);
    const hydrated = deserializeExploration(cloned);

    const direct = orderExploration(explored, { sweeps: 4, ...startOrder({ kind: "seed", seed: 2 }) });
    const fromWorker = orderExploration(hydrated, { sweeps: 4, ...startOrder({ kind: "seed", seed: 2 }) });
    expect(fromWorker.order.columns).toEqual(direct.order.columns);
    expect(fromWorker.order.crossings).toBe(direct.order.crossings);
    expect([...fromWorker.order.lanes]).toEqual([...direct.order.lanes]);

    const rebuilt = reconstructBranchGraph(explored, fromWorker.order);
    expect(rebuilt.columns.map(col => col.map(n => n.id))).toEqual(direct.columns.map(col => col.map(n => n.id)));
  });

  it("steps through multi-start and continuing search and settles cleanly (after full structuredClone)", () => {
    const request = structuredClone(buildRequest(1));
    const updates: LayoutWorkerUpdate[] = [];
    const step = createLayoutJobRunner(request, () => false, u => updates.push(u));
    let guard = 0;
    while (step() && guard++ < 500) {
      // advance incrementally
    }
    expect(updates.length).toBeGreaterThan(0);
    const last = updates[updates.length - 1];
    expect(last.jobId).toBe(1);
    expect(last.stats.settled).toBe(true);
    expect(last.stats.orderStarts).toBeGreaterThanOrEqual(5);
    expect(last.stats.next).toBe(request.search.from + last.stats.tried);
    expect(Number.isFinite(last.stats.shown)).toBe(true);
    expect(Number.isFinite(last.stats.best)).toBe(true);
    expect(last.stats.best).toBeLessThanOrEqual(last.stats.shown);
  });

  it("pauses and resumes an active search on serveLayoutWorker without losing search state or resetting next", async () => {
    const listeners: Array<(event: { data: LayoutWorkerIncoming }) => void> = [];
    const received: LayoutWorkerUpdate[] = [];
    const scope: WorkerMessageScope = {
      addEventListener: (_type, listener) => { listeners.push(listener); },
      postMessage: msg => { received.push(msg); }
    };
    serveLayoutWorker(scope);
    const send = (data: LayoutWorkerIncoming): void => {
      for (const listener of listeners) listener({ data });
    };

    const base = buildRequest(20);
    const req: LayoutWorkerRequest = {
      ...base,
      orderStarts: 0,
      skipInitialStarts: true,
      search: { from: 1, to: 16, patience: 20, leastGain: 0, alignmentEnabled: false }
    };
    send({ type: "solve", request: req });

    // Wait for at least one progress update, then pause mid-search.
    await new Promise<void>(resolve => {
      const poll = (): void => {
        if (received.some(u => u.stats.tried >= 4 && !u.stats.settled)) resolve();
        else setTimeout(poll, 10);
      };
      poll();
    });

    send({ type: "pause", jobId: 20 });
    const countAtPause = received.length;
    const pausedStats = received[received.length - 1].stats;
    expect(pausedStats.settled).toBe(false);
    expect(pausedStats.next).toBe(1 + pausedStats.tried);

    // Wait well past several 16 ms search ticks: zero updates may arrive while paused.
    await new Promise(resolve => setTimeout(resolve, 120));
    expect(received.length).toBe(countAtPause);

    // Resume and verify it continues from pausedStats.next all the way to cap without resetting.
    send({ type: "resume", jobId: 20 });
    await new Promise<void>(resolve => {
      const poll = (): void => {
        if (received.some(u => u.stats.settled)) resolve();
        else setTimeout(poll, 10);
      };
      poll();
    });

    const resumedUpdates = received.slice(countAtPause);
    expect(resumedUpdates.every(u => u.stats.next >= pausedStats.next)).toBe(true);
    const done = received[received.length - 1].stats;
    expect(done.status).toBe("capped");
    expect(done.tried).toBe(16);
    expect(done.next).toBe(17);
  });

  it("pauses and resumes cleanly in createLayoutWorkerClient fallback mode without emitting while paused", async () => {
    const client = createLayoutWorkerClient();
    const updates: LayoutWorkerUpdate[] = [];
    const base = buildRequest(21);
    const req: LayoutWorkerRequest = {
      ...base,
      orderStarts: 0,
      skipInitialStarts: true,
      search: { from: 1, to: 12, patience: 12, leastGain: 0, alignmentEnabled: false }
    };
    try {
      client.submit(req, update => updates.push(update));
      await new Promise<void>(resolve => {
        const poll = (): void => {
          if (updates.some(u => u.stats.tried >= 4 && !u.stats.settled)) resolve();
          else setTimeout(poll, 10);
        };
        poll();
      });

      client.pause(21);
      const countAtPause = updates.length;
      const nextAtPause = updates[updates.length - 1].stats.next;
      await new Promise(resolve => setTimeout(resolve, 100));
      expect(updates.length).toBe(countAtPause);

      client.resume(21);
      await new Promise<void>(resolve => {
        const poll = (): void => {
          if (updates.some(u => u.stats.settled)) resolve();
          else setTimeout(poll, 10);
        };
        poll();
      });
      const last = updates[updates.length - 1].stats;
      expect(last.settled).toBe(true);
      expect(last.tried).toBe(12);
      expect(last.next).toBe(13);
      expect(updates.slice(countAtPause).every(u => u.stats.next >= nextAtPause)).toBe(true);
    } finally {
      client.dispose();
    }
  });

  it("solves uncached Flow shape jobs incrementally with structuredClone parity", () => {
    const base = buildRequest(2);
    const req: LayoutWorkerRequest = structuredClone({
      ...base,
      stopAfterShape: true,
      shapeJob: {
        ownExploration: base.exploration,
        orderStarts: 2,
        orderSeed: null,
        orderSweeps: 4,
        sceneTuning: base.sceneTuning,
        costs: base.costs
      }
    });
    const updates: LayoutWorkerUpdate[] = [];
    const step = createLayoutJobRunner(req, () => false, u => updates.push(u));
    let guard = 0;
    while (step() && guard++ < 500) {
      // advance incrementally
    }
    expect(updates).toHaveLength(1);
    expect(updates[0].shapeResult).toBeDefined();
    expect(updates[0].shapeResult!.priced.length).toBeGreaterThan(0);
  });

  it("cancels stale jobs mid-flight when a newer job or cancel arrives on serveLayoutWorker", async () => {
    const listeners: Array<(event: { data: LayoutWorkerIncoming }) => void> = [];
    const received: LayoutWorkerUpdate[] = [];
    const scope: WorkerMessageScope = {
      addEventListener: (_type, listener) => { listeners.push(listener); },
      postMessage: msg => { received.push(msg); }
    };
    serveLayoutWorker(scope);
    const send = (data: LayoutWorkerIncoming): void => {
      for (const listener of listeners) listener({ data });
    };

    send({ type: "solve", request: buildRequest(10) });
    send({ type: "cancel", jobId: 10 });
    send({ type: "solve", request: buildRequest(11) });

    await new Promise<void>(resolve => {
      const poll = (): void => {
        if (received.some(u => u.jobId === 11 && u.stats.settled)) resolve();
        else setTimeout(poll, 5);
      };
      poll();
    });

    expect(received.filter(u => u.jobId === 10)).toHaveLength(0);
    expect(received.some(u => u.jobId === 11 && u.stats.settled)).toBe(true);
  });

  it("falls back safely in-process when Worker is unavailable (Node/Vitest)", async () => {
    const client = createLayoutWorkerClient();
    const updates: LayoutWorkerUpdate[] = [];
    try {
      await new Promise<void>(resolve => {
        client.submit(buildRequest(42), update => {
          updates.push(update);
          if (update.stats.settled) resolve();
        });
      });
      expect(updates.some(u => u.jobId === 42 && u.stats.settled)).toBe(true);
    } finally {
      client.dispose();
    }
  });

  it("recovers via in-process fallback without wedging if a Blob Worker errors asynchronously", async () => {
    const g = globalThis as Record<string, unknown>;
    const prevWorker = g.Worker;
    const prevScript = g.LAYOUT_WORKER_SCRIPT;
    const prevCreate = URL.createObjectURL;
    const prevRevoke = URL.revokeObjectURL;
    let revoked = 0;
    class FailingWorker {
      private listeners = new Map<string, Array<() => void>>();
      addEventListener(type: string, fn: () => void): void {
        const list = this.listeners.get(type) ?? [];
        list.push(fn);
        this.listeners.set(type, list);
      }
      postMessage(): void {
        setTimeout(() => {
          for (const fn of this.listeners.get("error") ?? []) fn();
        }, 0);
      }
      terminate(): void { /* noop */ }
    }
    g.Worker = FailingWorker;
    g.LAYOUT_WORKER_SCRIPT = "/* synthetic worker */";
    URL.createObjectURL = () => "blob:synthetic-layout-worker";
    URL.revokeObjectURL = () => { revoked++; };

    const client = createLayoutWorkerClient();
    const updates: LayoutWorkerUpdate[] = [];
    try {
      await new Promise<void>(resolve => {
        client.submit(buildRequest(77), update => {
          updates.push(update);
          if (update.stats.settled) resolve();
        });
      });
      expect(updates.some(u => u.jobId === 77 && u.stats.settled)).toBe(true);
      expect(revoked).toBe(1);
    } finally {
      client.dispose();
      g.Worker = prevWorker;
      if (prevScript === undefined) delete g.LAYOUT_WORKER_SCRIPT;
      else g.LAYOUT_WORKER_SCRIPT = prevScript;
      URL.createObjectURL = prevCreate;
      URL.revokeObjectURL = prevRevoke;
    }
  });
});
