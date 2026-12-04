// Activation wiring: which events actually cause the extension to drop its
// resolved-djLint state. Getting this wrong is invisible in normal use:
// changing djlint.executablePath would simply keep running the old djLint until
// the 5-minute TTL lapsed.
import { execa } from "execa";
import type { Mock } from "vitest";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as vscode from "vscode";

import { EngineManager, engineSettingKeys } from "../engine/select.js";
import { activate } from "../extension.js";
import { showWarning } from "../notify.js";
import { DjlintStatus } from "../status.js";
import { changeOf, flush, makeChannel, makeContext, makeDocument } from "./helpers.js";
import {
  control,
  fireWorkspaceEvent,
  resetVscode,
  setActiveDocument,
  Uri,
  workspaceListenerCount,
} from "./vscode-stub.js";

vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:fs/promises")>()),
  stat: vi.fn<() => Promise<object>>(async () => ({})),
}));
vi.mock("which-command", () => ({ whichCommand: async (command: string) => command }));
vi.mock("execa", async (importOriginal) => ({
  ...(await importOriginal<typeof import("execa")>()),
  execa: vi.fn<typeof import("execa").execa>(),
}));
vi.mock("@vscode/python-environments", () => ({ EXTENSION_ID: "ms-python.vscode-python-envs" }));
vi.mock("@vscode/python-extension", async () => ({
  default: await import("./python-extension-mock.js"),
}));

type Spawn = (
  exec: string,
  args: readonly string[],
) => Promise<{ exitCode: number; stdout: string }>;

const spawn = execa as unknown as Mock<Spawn>;

const document = makeDocument("/w/a.html", "<p>x</p>");

let context: vscode.ExtensionContext;

function probes(): number {
  return spawn.mock.calls.filter(([, args]) => args.includes("--version")).length;
}

/**
 * Whether `action` dropped the resolved djLint: warm the cache, run it, and see
 * whether the next lint has to probe again. Watching other side effects would
 * not discriminate, since Linter has a config listener of its own.
 * @param action - Fires the event under test, between two lints of `document`.
 * @returns Whether the lint after `action` probed djLint again.
 */
async function reacted(action: () => void): Promise<boolean> {
  fireWorkspaceEvent("open", document);
  await flush();
  const before = probes();
  action();
  await flush();
  fireWorkspaceEvent("open", document);
  await flush();
  return probes() > before;
}

describe("the extension", () => {
  // The extension imports these on first use. Imported here first, they come within flush() there.
  beforeAll(async () => {
    await Promise.all([
      import("../engine/subprocess/index.js"),
      import("@vscode/python-extension"),
    ]);
  });

  beforeEach(() => {
    resetVscode();
    control.configuration = { enableLinting: true, executablePath: "/bin/djlint" };
    spawn.mockReset();
    spawn.mockImplementation(async (_exec, args) => ({
      exitCode: 0,
      stdout: args.includes("--version") ? "djlint, version 1.44.2" : "",
    }));
    context = makeContext();
    activate(context);
  });

  afterEach(() => {
    for (const subscription of context.subscriptions) {
      subscription.dispose();
    }
  });

  describe(activate, () => {
    it("registers its listeners and the restart command", () => {
      expect(workspaceListenerCount("config")).toBeGreaterThan(0);
      expect(workspaceListenerCount("trust")).toBeGreaterThan(0);
      expect(control.commands.get("djlint.restart")).toBeTypeOf("function");
    });

    it("turns linting and linting while typing on and off for the active language", async () => {
      setActiveDocument(document);
      await control.commands.get("djlint.toggleLinting")?.();
      await control.commands.get("djlint.toggleLintOnType")?.();

      expect(control.configurationUpdates).toMatchObject([
        { key: "enableLinting", overrideInLanguage: true, value: false },
        { key: "lintOnType", overrideInLanguage: true, value: true },
      ]);
    });

    it("makes djLint the formatter of the active language", async () => {
      setActiveDocument(document);
      await control.commands.get("djlint.useAsFormatter")?.();

      expect(control.configurationUpdates).toMatchObject([
        { key: "editor.defaultFormatter", overrideInLanguage: true, value: "monosans.djlint" },
      ]);
    });

    it("changes no setting from a language command without an editor", async () => {
      await control.commands.get("djlint.toggleLinting")?.();
      await control.commands.get("djlint.useAsFormatter")?.();

      expect(control.configurationUpdates).toStrictEqual([]);
    });

    it("opens the settings of the extension", async () => {
      await control.commands.get("djlint.openSettings")?.();

      expect(control.executedCommands).toStrictEqual([
        { args: ["@ext:monosans.djlint"], id: "workbench.action.openSettings" },
      ]);
    });

    it("shows its logs, and its menu", async () => {
      let menus = 0;
      control.quickPick = () => {
        menus += 1;
        return void 0;
      };
      await control.commands.get("djlint.showLogs")?.();
      await control.commands.get("djlint.showMenu")?.();

      expect(control.outputChannels[0]?.shownCount).toBe(1);
      expect(menus).toBe(1);
    });

    it("opens one output channel", () => {
      expect(control.outputChannels).toHaveLength(1);
    });

    it.each(engineSettingKeys)("re-resolves when djlint.%s changes", async (key) => {
      await expect(
        reacted(() => {
          fireWorkspaceEvent("config", changeOf(`djlint.${key}`));
        }),
      ).resolves.toBe(true);
    });

    it("does not pay for that when an output-only setting changes", async () => {
      await expect(
        reacted(() => {
          fireWorkspaceEvent("config", changeOf("djlint.maxLineLength"));
        }),
      ).resolves.toBe(false);
    });

    it("does not react to other extensions' settings", async () => {
      await expect(
        reacted(() => {
          fireWorkspaceEvent("config", changeOf("editor.tabSize"));
        }),
      ).resolves.toBe(false);
    });

    it("re-resolves on djLint: Restart", async () => {
      await expect(
        reacted(() => {
          control.commands.get("djlint.restart")?.();
        }),
      ).resolves.toBe(true);
    });

    it("re-resolves when the workspace is trusted", async () => {
      await expect(
        reacted(() => {
          fireWorkspaceEvent("trust");
        }),
      ).resolves.toBe(true);
    });

    it.each([
      [
        "djLint: Restart",
        (): void => {
          control.commands.get("djlint.restart")?.();
        },
      ],
      [
        "a djLint setting changes",
        (): void => {
          fireWorkspaceEvent("config", changeOf("djlint.maxLineLength"));
        },
      ],
      [
        "a configuration file changes",
        (): void => {
          fireWorkspaceEvent("files", Uri.file("/w/pyproject.toml"));
        },
      ],
    ])("shows a warning again after %s", async (event, fire) => {
      const warning = `djLint: before ${event}`;
      await showWarning(warning, makeChannel());
      fire();
      await showWarning(warning, makeChannel());

      expect(control.shownWarnings).toStrictEqual([warning, warning]);
    });

    it("shows a warning once through another extension's setting changing", async () => {
      await showWarning("djLint: before editor.tabSize", makeChannel());
      fireWorkspaceEvent("config", changeOf("editor.tabSize"));
      await showWarning("djLint: before editor.tabSize", makeChannel());

      expect(control.shownWarnings).toStrictEqual(["djLint: before editor.tabSize"]);
    });

    describe("when the active Python environment changes", () => {
      let fireEnvironmentChange: () => void;
      let activePath: string;

      beforeEach(() => {
        fireEnvironmentChange = (): void => void 0;
        activePath = "/py";
        const environments = {
          getActiveEnvironmentPath: () => ({ path: activePath }),
          onDidChangeActiveEnvironmentPath: (listener: () => void) => {
            fireEnvironmentChange = listener;
            return { dispose: () => void 0 };
          },
          resolveEnvironment: async ({ path }: { path: string }) => ({
            executable: { uri: { fsPath: path } },
          }),
        };
        control.extensions.set("ms-python.python", { exports: { environments }, isActive: true });
        control.configuration = { enableLinting: true, useVenv: true };
      });

      it("resolves djLint for the new environment", async () => {
        await expect(
          reacted(() => {
            activePath = "/other";
            fireEnvironmentChange();
          }),
        ).resolves.toBe(true);
      });

      it("lints after forgetting, so the status shows the new djLint", async () => {
        control.documents = [document];
        fireWorkspaceEvent("open", document);
        await flush();
        const update = vi.spyOn(DjlintStatus.prototype, "update");
        activePath = "/other";
        fireEnvironmentChange();
        await flush();

        expect(update.mock.lastCall?.[2]).toBe("/other -m djlint");

        update.mockRestore();
      });

      it("keeps the engines, and with them a running Pyodide", async () => {
        const reset = vi.spyOn(EngineManager.prototype, "reset");
        fireWorkspaceEvent("open", document);
        await flush();
        reset.mockClear();
        fireEnvironmentChange();
        await flush();

        expect(reset).not.toHaveBeenCalled();

        reset.mockRestore();
      });
    });

    it("relints open documents after a restart", async () => {
      control.documents = [document];
      await flush();
      const lintRuns = (): number => spawn.mock.calls.length - probes();
      const before = lintRuns();
      control.commands.get("djlint.restart")?.();
      await flush();

      expect(lintRuns()).toBe(before + 1);
    });
  });

  // Config changes fire for the whole window, and most belong to other
  // extensions. Rejecting those must cost a constant number of queries, not one
  // per lint setting per open document, which is what it degrades into without
  // the parent-section early-out.
  describe("the cost of a configuration change", () => {
    const documents = Array.from({ length: 8 }, (_unused, index) =>
      makeDocument(`/w/${index}.html`),
    );

    function queriesFor(
      answer: (query: string) => boolean,
      openDocuments: readonly unknown[],
    ): string[] {
      const asked: string[] = [];
      control.documents = openDocuments;
      fireWorkspaceEvent("config", {
        affectsConfiguration: (query: string) => {
          asked.push(query);
          return answer(query);
        },
      });
      return asked;
    }

    it("is constant for a change that is not ours", () => {
      const withNoDocuments = queriesFor(() => false, []);
      const withEight = queriesFor(() => false, documents);

      expect(withEight).toHaveLength(withNoDocuments.length);
      // The status item also follows which formatter a language uses.
      expect(new Set(withEight.map((query) => query.split(".")[0]))).toStrictEqual(
        new Set(["djlint", "editor"]),
      );
    });

    it("is constant for a setting that only picks which djLint runs", () => {
      const { affectsConfiguration } = changeOf("djlint.executablePath");
      const answer = (query: string): boolean => affectsConfiguration(query);

      expect(queriesFor(answer, documents)).toHaveLength(queriesFor(answer, []).length);
    });
  });

  describe("disposal", () => {
    it("leaves only disposable subscriptions, which dispose cleanly", () => {
      const local = makeContext();
      activate(local);

      expect(
        local.subscriptions.every((subscription) => typeof subscription.dispose === "function"),
      ).toBe(true);
      expect(() => {
        for (const subscription of local.subscriptions) {
          subscription.dispose();
        }
      }).not.toThrow();
    });
  });
});
