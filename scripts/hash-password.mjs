import { escapeForEnvFile, hashPassword, passwordProblem, prompter } from "./password.mjs";

const p = prompter();
const password = await p.ask("New password (12 characters or more; it stays hidden as you type): ", true);
p.close();
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}
const hash = await hashPassword(password);
console.log(`\nFor .env.local (each $ is escaped):\nADMIN_PASSWORD_HASH=${escapeForEnvFile(hash)}\n\nFor Vercel's environment variables:\n${hash}`);
