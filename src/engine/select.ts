import * as vscode from "vscode";

import { getConfiguredPath } from "../config.js";
import { isVirtualDocument, workspaceScopeKey } from "../paths.js";
import { DjlintUnavailableError } from "./types.js";
import type { DjlintEngine, LintDiagnostic } from "./types.js";

export const engineSettingKeys: readonly string[] = [
  "executablePath",
  "importStrategy",
  "pythonPath",
  "useVenv",
];

/** Loads the code of an engine on its first run, so that activation leaves it out. */
export class LazyEngine implements DjlintEngine {
  #engine: Promise<DjlintEngine> | undefined;
  #disposed = false;
  readonly #load: () => Promise<DjlintEngine>;

  constructor(load: () => Promise<DjlintEngine>) {
    this.#load = load;
  }

  async format(
    document: vscode.TextDocument,
    config: vscode.WorkspaceConfiguration,
    formattingOptions: vscode.FormattingOptions,
    token: vscode.CancellationToken,
  ): Promise<string> {
    const engine = await this.#loaded();
    return engine.format(document, config, formattingOptions, token);
  }

  async lint(
    document: vscode.TextDocument,
    config: vscode.WorkspaceConfiguration,
    token: vscode.CancellationToken,
  ): Promise<LintDiagnostic[]> {
    const engine = await this.#loaded();
    return engine.lint(document, config, token);
  }

  dispose(): void {
    this.#disposed = true;
    void this.#disposeLoaded();
  }

  async #loaded(): Promise<DjlintEngine> {
    this.#throwIfDisposed();
    this.#engine ??= this.#load();
    const engine = await this.#engine;
    this.#throwIfDisposed();
    return engine;
  }

  async #disposeLoaded(): Promise<void> {
    // A load that failed left nothing to dispose, and its error went to the run that started it.
    const engine = await this.#engine?.catch(() => void 0);
    engine?.dispose();
  }

  #throwIfDisposed(): void {
    if (this.#disposed) {
      throw new vscode.CancellationError();
    }
  }
}

export class FallbackEngine implements DjlintEngine {
  #secondary: DjlintEngine | undefined;
  readonly #fallbackLogged = new Set<string>();
  #disposed = false;
  readonly #primary: DjlintEngine;
  readonly #makeSecondary: () => DjlintEngine;
  readonly #outputChannel: vscode.LogOutputChannel;

  constructor(
    primary: DjlintEngine,
    makeSecondary: () => DjlintEngine,
    outputChannel: vscode.LogOutputChannel,
  ) {
    this.#primary = primary;
    this.#makeSecondary = makeSecondary;
    this.#outputChannel = outputChannel;
  }

  async format(
    document: vscode.TextDocument,
    config: vscode.WorkspaceConfiguration,
    formattingOptions: vscode.FormattingOptions,
    token: vscode.CancellationToken,
  ): Promise<string> {
    return this.#dispatch(document, config, async (engine) =>
      engine.format(document, config, formattingOptions, token),
    );
  }

  async lint(
    document: vscode.TextDocument,
    config: vscode.WorkspaceConfiguration,
    token: vscode.CancellationToken,
  ): Promise<LintDiagnostic[]> {
    return this.#dispatch(document, config, async (engine) => engine.lint(document, config, token));
  }

  dispose(): void {
    this.#disposed = true;
    this.#primary.dispose();
    this.#secondary?.dispose();
  }

  async #dispatch<R>(
    document: vscode.TextDocument,
    config: vscode.WorkspaceConfiguration,
    call: (engine: DjlintEngine) => Promise<R>,
  ): Promise<R> {
    // Only the bundled djLint can read the configuration of a virtual workspace.
    const shouldPreferBundled =
      isVirtualDocument(document) &&
      !getConfiguredPath(config, "executablePath") &&
      !getConfiguredPath(config, "pythonPath");
    if (shouldPreferBundled || config.get<string>("importStrategy") === "useBundled") {
      return call(this.#secondaryEngine());
    }
    try {
      return await call(this.#primary);
    } catch (e) {
      if (!(e instanceof DjlintUnavailableError)) {
        throw e;
      }
      this.#logFallback(workspaceScopeKey(document));
      return call(this.#secondaryEngine());
    }
  }

  #secondaryEngine(): DjlintEngine {
    if (this.#disposed) {
      throw new vscode.CancellationError();
    }
    this.#secondary ??= this.#makeSecondary();
    return this.#secondary;
  }

  #logFallback(scope: string): void {
    if (this.#fallbackLogged.has(scope)) {
      return;
    }
    this.#fallbackLogged.add(scope);
    this.#outputChannel.info("djLint not found in the environment; using the bundled runtime.");
  }
}

export class EngineManager implements vscode.Disposable {
  #engine: DjlintEngine | undefined;
  readonly #createEngine: () => DjlintEngine;

  constructor(createEngine: () => DjlintEngine) {
    this.#createEngine = createEngine;
  }

  get engine(): DjlintEngine {
    this.#engine ??= this.#createEngine();
    return this.#engine;
  }

  reset(): void {
    this.#engine?.dispose();
    this.#engine = void 0;
  }

  dispose(): void {
    this.reset();
  }
}
