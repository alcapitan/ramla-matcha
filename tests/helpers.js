import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";

export const ROOT = path.resolve(import.meta.dirname, "..");

export async function startTestServer(extraEnv = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ramla-test-"));
  const port = 34000 + Math.floor(Math.random() * 20000);
  const baseUrl = `http://127.0.0.1:${port}`;
  const adminPassword = extraEnv.ADMIN_PASSWORD ?? "test-secret-password";

  const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: tmpDir,
      DB_PATH: path.join(tmpDir, "test.db"),
      SITE_URL: extraEnv.SITE_URL ?? "https://ramla-matcha.com",
      ADMIN_PASSWORD: adminPassword,
      ...extraEnv,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Server startup timeout")), 5000);
    let stderr = "";
    child.stderr.on("data", (c) => (stderr += String(c)));
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes(`port ${port}`)) { clearTimeout(timeout); resolve(); }
    });
    child.on("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Server exited early (${code}): ${stderr}`));
    });
  });

  let ipCounter = 1;
  const req = (pathname, { method = "GET", body, cookie, ip, headers = {} } = {}) => {
    const h = { ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    if (cookie) h.cookie = cookie;
    if (ip) h["x-forwarded-for"] = ip;
    return fetch(`${baseUrl}${pathname}`, {
      method,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
  };

  async function loginAdmin(password = adminPassword) {
    const res = await req("/api/admin/login", { method: "POST", body: { password }, ip: `10.0.1.${ipCounter++}` });
    const cookie = res.headers.get("set-cookie")?.split(";")[0] || "";
    return { res, cookie };
  }

  return {
    baseUrl,
    tmpDir,
    adminPassword,
    req,
    nextIp: () => `10.0.2.${ipCounter++}`,
    loginAdmin,
    close() {
      child.kill("SIGTERM");
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}
