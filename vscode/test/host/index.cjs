// Runs inside VS Code (run.sh): the real API instead of the fake one. What needs a click on a message stays with test/app.test.mjs.
const assert = require("node:assert/strict");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
const vscode = require("vscode");

const ID = "b0000000-0000-4000-8000-000000000001";
const CONTENT = "You are a reviewer.\nCost: $1 {x}";

exports.run = async function run() {
  const { session, startStub } = await import("../../../cli/test/support/stub-server.mjs");
  const stub = await startStub({ prompts: [{ id: ID, title: "Code review", createdAt: "2027-01-01T10:00:00Z", content: CONTENT }] });
  try {
    writeFileSync(join(process.env.PROMPTPRINTER_CONFIG_DIR, "session.json"), JSON.stringify({ server: stub.url, ...session("a1", "r1") }));
    await vscode.workspace.getConfiguration("promptprinter").update("serverUrl", stub.url, vscode.ConfigurationTarget.Global);

    const extension = vscode.extensions.getExtension("promptprinter.promptprinter");
    assert.ok(extension, "the editor doesn't know the extension");
    await extension.activate();
    const commands = await vscode.commands.getCommands(true);
    for (const { command } of extension.packageJSON.contributes.commands) assert.ok(commands.includes(command), command);

    await vscode.commands.executeCommand("promptprinter.saved.focus");
    for (let i = 0; i < 100 && !stub.requests.some(({ url }) => url.startsWith("/api/cli/prompts?")); i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const list = stub.requests.find(({ url }) => url.startsWith("/api/cli/prompts?"));
    assert.ok(list, "the side bar never asked for the list");
    assert.equal(list.headers.authorization, "Bearer a1");
    assert.match(list.headers["user-agent"], /^promptprinter-vscode\//);

    const file = await vscode.workspace.openTextDocument({ content: "ab" });
    const editor = await vscode.window.showTextDocument(file);
    editor.selection = new vscode.Selection(0, 1, 0, 1);
    await vscode.commands.executeCommand("promptprinter.insert", { id: ID, title: "Code review" });
    assert.equal(file.getText().replaceAll("\r\n", "\n"), `a${CONTENT}b`);

    await vscode.commands.executeCommand("promptprinter.copy", { id: ID, title: "Code review" });
    assert.equal(await vscode.env.clipboard.readText(), CONTENT);

    await vscode.commands.executeCommand("promptprinter.show", { id: ID, title: "Code review" });
    const tab = vscode.workspace.textDocuments.find(({ uri }) => uri.scheme === "promptprinter");
    assert.equal(tab?.getText(), CONTENT);
    assert.equal(tab.languageId, "markdown");
    console.log("promptprinter: all checks inside VS Code passed");
  } finally {
    await stub.close();
  }
};
