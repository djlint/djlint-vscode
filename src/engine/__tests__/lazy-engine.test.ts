// LazyEngine keeps an engine's code out of activation, and must neither load
// it for a disposed engine nor leave the engine it loaded running.
import type { Mock } from "vitest";
import { describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";

import {
  flush,
  formattingOptions,
  liveToken,
  makeConfig,
  makeDocument,
} from "../../__tests__/helpers.js";
import { LazyEngine } from "../select.js";
import type { DjlintEngine } from "../types.js";

const document = makeDocument("/w/a.html");
const config = makeConfig();

function makeLazy(): {
  engine: LazyEngine;
  inner: DjlintEngine;
  load: Mock<() => Promise<DjlintEngine>>;
  loaded: () => void;
} {
  const inner: DjlintEngine = {
    dispose: vi.fn<() => void>(),
    format: async () => "FORMATTED",
    lint: async () => [],
  };
  const { promise, resolve } = Promise.withResolvers<DjlintEngine>();
  const load = vi.fn<() => Promise<DjlintEngine>>(async () => promise);
  return {
    engine: new LazyEngine(load),
    inner,
    load,
    loaded: () => {
      resolve(inner);
    },
  };
}

async function format(engine: LazyEngine): Promise<string> {
  return engine.format(document, config, formattingOptions, liveToken());
}

describe(LazyEngine, () => {
  it("loads the engine on the first run, once for every run", async () => {
    const { engine, load, loaded } = makeLazy();

    expect(load).not.toHaveBeenCalled();

    const runs = [format(engine), engine.lint(document, config, liveToken())];
    loaded();

    await expect(Promise.all(runs)).resolves.toStrictEqual(["FORMATTED", []]);

    await format(engine);

    expect(load).toHaveBeenCalledOnce();
  });

  it("disposes the engine it loaded", async () => {
    const { engine, inner, loaded } = makeLazy();
    loaded();
    await format(engine);

    engine.dispose();
    await flush();

    expect(inner.dispose).toHaveBeenCalledOnce();
  });

  it("passes a failed load to the run, and disposes cleanly after it", async () => {
    const failure = new Error("load failed");
    const engine = new LazyEngine(async () => {
      throw failure;
    });

    await expect(format(engine)).rejects.toBe(failure);

    engine.dispose();
    await flush();
  });

  it("loads nothing once disposed", async () => {
    const { engine, load } = makeLazy();
    engine.dispose();

    await expect(format(engine)).rejects.toBeInstanceOf(vscode.CancellationError);
    expect(load).not.toHaveBeenCalled();
  });

  it("cancels a run disposed while the engine loads, and disposes the engine", async () => {
    const { engine, inner, loaded } = makeLazy();
    const run = format(engine);
    engine.dispose();
    loaded();

    await expect(run).rejects.toBeInstanceOf(vscode.CancellationError);

    await flush();

    expect(inner.dispose).toHaveBeenCalledOnce();
  });
});
