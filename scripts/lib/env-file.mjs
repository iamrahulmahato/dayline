// Small helpers for reading and updating .env files without touching other lines.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

export function readEnvFile(path) {
  const values = {};
  if (!existsSync(path)) return values;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

/** Sets keys in an env file, keeping comments, order, and any other keys. */
export function writeEnvFile(path, updates, header) {
  const lines = existsSync(path) ? readFileSync(path, "utf8").split(/\r?\n/) : header ? [header, ""] : [];
  const pending = new Map(Object.entries(updates).filter(([, v]) => v !== undefined && v !== null));
  const out = lines.map((line) => {
    const match = /^\s*([A-Z0-9_]+)\s*=/.exec(line);
    if (match && pending.has(match[1])) {
      const value = pending.get(match[1]);
      pending.delete(match[1]);
      return `${match[1]}=${value}`;
    }
    return line;
  });
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  for (const [key, value] of pending) out.push(`${key}=${value}`);
  writeFileSync(path, `${out.join("\n")}\n`);
}

/** Removes keys from an env file, keeping everything else. */
export function dropEnvKeys(path, keys) {
  if (!existsSync(path)) return;
  const drop = new Set(keys);
  const lines = readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter((line) => {
      const match = /^\s*([A-Z0-9_]+)\s*=/.exec(line);
      return !(match && drop.has(match[1]));
    });
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  writeFileSync(path, `${lines.join("\n")}\n`);
}

export function secret(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}
