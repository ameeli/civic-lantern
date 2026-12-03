import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import http from "node:http";
import { test } from "node:test";

// Exercises the proxy's HTTP control protocol and observable forwarding behavior.
test("fault proxy uses fixed patterns and keeps exception details private", async (t) => {
  const upstream = http.createServer((req, res) => {
    if (req.url === "/disconnect") return req.socket.destroy();
    res.writeHead(200, { "content-type": "text/plain" });
    res.end(req.url);
  });
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  t.after(() => upstream.close());

  const reservation = http.createServer();
  reservation.listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));

  const proxy = spawn(
    process.execPath,
    [new URL("./fault-proxy.mjs", import.meta.url).pathname],
    {
      env: {
        ...process.env,
        FAULT_PROXY_PORT: String(port),
        FAULT_PROXY_UPSTREAM: `http://127.0.0.1:${upstream.address().port}`,
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  t.after(async () => {
    const exited = once(proxy, "exit");
    proxy.kill();
    await exited;
  });
  await once(proxy.stdout, "data");

  const base = `http://127.0.0.1:${port}`;
  const setRules = async (rules) => {
    const response = await fetch(`${base}/__faults`, {
      method: "PUT",
      body: JSON.stringify(rules),
    });
    assert.equal(response.status, 200);
    await response.text();
  };
  const get = (path) => fetch(base + path);

  const malformed = await fetch(`${base}/__faults`, {
    method: "PUT",
    body: "{",
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { error: "invalid JSON" });

  for (const [match, paths] of [
    ["/election-spending/cycles$", ["/api/v1/election-spending/cycles"]],
    ["/election-spending/2022$", ["/api/v1/election-spending/2022"]],
    [
      "office=S.*cycle=2022|cycle=2022.*office=S",
      ["/candidates?office=S&cycle=2022", "/candidates?cycle=2022&office=S"],
    ],
  ]) {
    await setRules([{ match, status: 503, times: 1 }]);
    for (const path of paths) {
      // Reset the hit limit for each query-parameter order.
      await setRules([{ match, status: 503, times: 1 }]);
      const failed = await get(path);
      assert.equal(failed.status, 503);
      await failed.text();
      assert.equal(await (await get(path)).text(), path);
    }
  }

  const virtualMatch = "(/election-spending/|[?&]cycle=)2022";
  await setRules([{ match: virtualMatch, rewrite: ["2022", "2024"] }]);
  for (const path of [
    "/election-spending/2022",
    "/candidates?cycle=2022",
    "/candidates?office=S&cycle=2022",
  ]) {
    assert.equal(
      await (await get(path)).text(),
      path.replaceAll("2022", "2024"),
    );
  }
  await setRules([{ match: "/election-spending/cycles$", json: [2024, 2022] }]);
  assert.deepEqual(
    await (await get("/election-spending/cycles")).json(),
    [2024, 2022],
  );

  // Arbitrary expressions, including invalid syntax, cannot execute or crash the proxy.
  await setRules([
    { match: "(", status: 503 },
    { match: ".*", status: 503 },
  ]);
  const ordinary = await get("/ordinary");
  assert.equal(ordinary.headers.get("content-type"), "text/plain");
  assert.equal(await ordinary.text(), "/ordinary");
  const disconnected = await get("/disconnect");
  assert.equal(disconnected.status, 502);
  assert.equal(
    await disconnected.text(),
    "fault proxy: upstream request failed",
  );

  await setRules([{ match: "/election-spending/2022$", drop: true }]);
  await assert.rejects(get("/election-spending/2022"));
  const cleared = await fetch(`${base}/__faults`, { method: "DELETE" });
  assert.equal(cleared.status, 200);
  await cleared.text();
  assert.deepEqual(await (await get("/__faults")).json(), []);
  assert.equal(
    await (await get("/election-spending/2022")).text(),
    "/election-spending/2022",
  );
});
