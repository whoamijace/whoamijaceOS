// Starts the real server on a spare port with throwaway data.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, access } from "node:fs/promises";
import { request } from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
const PORT = 8971, tmp = (n) => mkdtemp(path.join(os.tmpdir(), n));
const call = (method, url, { headers = {}, body } = {}) => new Promise((ok, no) => {
  const r = request({ host: "127.0.0.1", port: PORT, method, path: url, headers }, (res) => { let t = ""; res.on("data", (c) => (t += c)).on("end", () => ok({ code: res.statusCode, text: t })); });
  r.on("error", no).end(body);
});
test("only this PC and the private name get in, and backups report themselves", async (t) => {
  const data = await tmp("getup-d-"), second = await tmp("getup-b-");
  const p = spawn(process.execPath, ["app/server.mjs"], { env: { ...process.env, PORT, GETUP_DATA: data, GETUP_BACKUP: second } });
  t.after(() => p.kill());
  await new Promise((ok, no) => { p.stdout.once("data", ok); p.once("exit", () => no(new Error("server stopped"))); });
  const J = { "x-getup": "1", "content-type": "application/json" };
  assert.equal((await call("GET", "/api/health")).code, 200);
  assert.equal((await call("GET", "/api/health", { headers: { host: "pc.tail1.ts.net" } })).code, 200);
  assert.equal((await call("GET", "/api/health", { headers: { host: "evil.example" } })).code, 403);
  assert.equal((await call("POST", "/api/sync", { body: "{}" })).code, 403); // no header, so no other website can write
  assert.equal((await call("GET", "/..%2f..%2fpackage.json")).code, 404);
  assert.equal((await call("POST", "/api/capture", { headers: J, body: '{"text":"hello"}' })).code, 200);
  for (const a of Object.values(os.networkInterfaces()).flat().filter((a) => a.family === "IPv4" && !a.internal))
    await assert.rejects(new Promise((ok, no) => { const s = net.connect({ host: a.address, port: PORT, timeout: 1500 }, () => { s.destroy(); ok(); }); s.on("error", no).on("timeout", () => { s.destroy(); no(new Error("timeout")); }); }));
  const { backup } = JSON.parse((await call("GET", "/api/health")).text);
  assert.deepEqual(Object.keys(backup), ["at", "second"]);
  await access(path.join(data, "push.json"));
});
