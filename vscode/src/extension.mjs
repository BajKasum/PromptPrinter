import * as vscode from "vscode";
import { createApp } from "./app.mjs";

// The only file that loads `vscode`, which exists inside the editor alone. Everything else gets it handed in, so tests can run without one.
export function activate(context) {
  createApp(vscode, context).register();
}
