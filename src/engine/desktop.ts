import * as vscode from "vscode";

import type { PythonEnvironments } from "../python/environment.js";
import type { DjlintStatus } from "../status.js";
import { FallbackEngine, LazyEngine } from "./select.js";
import type { DjlintEngine } from "./types.js";

export function createDesktopEngine(
  extensionUri: vscode.Uri,
  outputChannel: vscode.LogOutputChannel,
  pythonEnvironments: PythonEnvironments,
  status: DjlintStatus,
): DjlintEngine {
  const { isTrusted } = vscode.workspace;
  function makePyodide(): DjlintEngine {
    return new LazyEngine(async () => {
      const [{ getDocumentFolder }, { PyodideEngine }, { createNodeWorker }] = await Promise.all([
        import("./document-folder.js"),
        import("./pyodide/index.js"),
        import("./pyodide/node-worker.js"),
      ]);
      return new PyodideEngine(
        () =>
          createNodeWorker(
            vscode.Uri.joinPath(extensionUri, "dist", "pyodide-worker.cjs").fsPath,
            vscode.Uri.joinPath(extensionUri, "assets", "pyodide").fsPath,
          ),
        outputChannel,
        isTrusted,
        status,
        getDocumentFolder,
      );
    });
  }
  return isTrusted
    ? new FallbackEngine(
        new LazyEngine(async () => {
          const { SubprocessEngine } = await import("./subprocess/index.js");
          return new SubprocessEngine(outputChannel, pythonEnvironments, status);
        }),
        makePyodide,
        outputChannel,
      )
    : makePyodide();
}
