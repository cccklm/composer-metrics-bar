#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { change, inspect } from "./scripts/installer.mjs";

const help = [
  "Composer Metrics Bar · Windows x64 · T3 Code v0.1.13",
  "node cli.mjs <check|install|restore> [--asar <path-to-server.asar>] [--yes]",
  "Exit T3 Code before installing or restoring. Use --yes to confirm without a prompt.",
].join("\n");

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { asar: { type: "string" }, yes: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help) return console.log(help);
  const [command] = positionals;
  if (positionals.length !== 1 || !["check", "install", "restore"].includes(command)) throw new Error(help);
  if (!values.asar && (process.platform !== "win32" || !process.env.LOCALAPPDATA)) {
    throw new Error("Automatic detection requires Windows. Use --asar to check an extracted copy.");
  }
  const target = values.asar ?? path.join(process.env.LOCALAPPDATA, "Programs", "t3code", "resources", "server.asar");
  const info = inspect(target);
  console.log(`Archive: ${info.target}\nBackup:  ${info.backup}\nState:   ${info.state}`);
  if (command === "check") return;
  if (info.state === (command === "install" ? "installed" : "original")) return console.log("Already in the requested state.");
  if (!values.yes) {
    if (!stdin.isTTY || !stdout.isTTY) throw new Error("Confirmation required. Run interactively or pass --yes.");
    const prompt = createInterface({ input: stdin, output: stdout });
    let answer;
    try {
      answer = await prompt.question(`Exit T3 Code before continuing. Proceed with ${command}? [y/N] `);
    } finally {
      prompt.close();
    }
    if (!/^(y|yes)$/i.test(answer.trim())) return console.log("Cancelled.");
  }
  const result = change(info.target, command);
  console.log(`Verified state: ${result.state}. You can now start T3 Code.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
