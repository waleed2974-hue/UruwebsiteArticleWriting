import { execFileSync } from "node:child_process";

/**
 * Stops a site that an earlier "BUILD AND RUN" window is still serving on this port. Its window then closes the database itself.
 * Anything else using the port is left alone. Returns true when a copy was stopped.
 */
export function stopEarlierCopy(port) {
  if (process.platform !== "win32") return false;
  const script = `
    $c = Get-NetTCPConnection -State Listen -LocalPort ${Number(port)} -ErrorAction Ignore | Select-Object -First 1
    if (-not $c) { exit }
    $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"
    $q = Get-CimInstance Win32_Process -Filter "ProcessId=$($p.ParentProcessId)"
    if ($p.CommandLine -match 'next[\\\\/]dist[\\\\/]bin[\\\\/]next.* start -p ${Number(port)}' -and $q.CommandLine -match 'scripts[\\\\/]launch\\.mjs') { Stop-Process -Id $p.ProcessId -Force; 'stopped' }`;
  return execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], { encoding: "utf8" }).includes("stopped");
}
