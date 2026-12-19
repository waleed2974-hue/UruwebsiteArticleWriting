import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";

/** Asks questions one at a time. Pass `hidden` to keep the answer off the screen. */
export function prompter() {
  let muted = false;
  const output = new Writable({ write: (c, e, cb) => { if (!muted) process.stdout.write(c, e); cb(); } });
  const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  rl.on("SIGINT", () => process.exit(1));
  const lines = rl[Symbol.asyncIterator]();
  return {
    async ask(question, hidden = false) {
      process.stdout.write(question);
      muted = hidden;
      const { value, done } = await lines.next();
      muted = false;
      if (hidden) process.stdout.write("\n");
      if (done) throw new Error("No answer was given.");
      return value;
    },
    close: () => rl.close(),
  };
}

export function passwordProblem(p) {
  if (p.length < 12) return "Use at least 12 characters.";
  if (Buffer.byteLength(p) > 72) return "Use a shorter password: only the first 72 bytes count.";
  return "";
}
export const hashPassword = (p) => bcrypt.hash(p, 12);
/** Next.js reads $name in .env files as a variable, so every $ must be escaped. */
export const escapeForEnvFile = (hash) => hash.replaceAll("$", "\\$");
