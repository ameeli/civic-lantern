// Fault-injecting reverse proxy between the e2e Next server and the backend, so
// specs can make individual backend calls fail. Playwright starts it (see
// playwright.config.ts); specs program it over HTTP:
//
//   PUT    /__faults  JSON array of rules; resets hit counts and the request log
//   DELETE /__faults  clears the rules
//   GET    /__faults  the request log since the last PUT/DELETE
//
// Every other request goes through the first rule whose fixed `match` pattern matches
// its path and query (rules with `times` stop matching after that many hits),
// or straight to the backend. A rule does one of:
//   status [+ body, contentType]  answer with that status (body defaults to JSON)
//   json                          answer 200 with this JSON
//   drop                          destroy the socket, like a crashed backend
//   rewrite: [from, to]           forward with `from` replaced by `to` in the URL
import http from "node:http";

const port = Number(process.env.FAULT_PROXY_PORT);
const upstream = new URL(process.env.FAULT_PROXY_UPSTREAM).origin;

// Only the patterns used by the fault suite are supported. HTTP control input
// selects a precompiled pattern; it never supplies regular-expression syntax.
const patterns = new Map([
  ["/election-spending/cycles$", /\/election-spending\/cycles$/],
  ["/election-spending/2022$", /\/election-spending\/2022$/],
  [
    "/election-spending/2022/freshness$",
    /\/election-spending\/2022\/freshness$/,
  ],
  [
    "(/election-spending/|[?&]cycle=)2022",
    /(\/election-spending\/|[?&]cycle=)2022/,
  ],
  [
    "office=S.*cycle=2022|cycle=2022.*office=S",
    /office=S.*cycle=2022|cycle=2022.*office=S/,
  ],
]);

let rules = [];
let hits = [];
let log = [];

function reset(next) {
  rules = next;
  hits = next.map(() => 0);
  log = [];
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "[]"));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function control(req, res) {
  const reply = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.method === "GET") return reply(200, log);
  if (req.method === "DELETE") {
    reset([]);
    return reply(200, { ok: true });
  }
  if (req.method === "PUT") {
    return readJson(req).then(
      (next) => {
        reset(next);
        reply(200, { ok: true });
      },
      () => reply(400, { error: "invalid JSON" }),
    );
  }
  reply(405, { error: "method not allowed" });
}

function forward(req, res, url) {
  const upstreamReq = http.request(
    upstream + url,
    {
      method: req.method,
      headers: { ...req.headers, host: new URL(upstream).host },
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode, upstreamRes.headers);
      upstreamRes.pipe(res);
    },
  );
  upstreamReq.on("error", () => {
    res.writeHead(502, { "content-type": "text/plain" });
    res.end("fault proxy: upstream request failed");
  });
  req.pipe(upstreamReq);
}

http
  .createServer((req, res) => {
    if (req.url.startsWith("/__faults")) return control(req, res);

    const index = rules.findIndex(
      (rule, i) =>
        patterns.get(rule.match)?.test(req.url) &&
        (rule.times === undefined || hits[i] < rule.times),
    );
    const rule = rules[index];
    if (rule) hits[index] += 1;
    log.push({ url: req.url, rule: index });

    if (!rule) return forward(req, res, req.url);
    if (rule.drop) return req.socket.destroy();
    if (rule.rewrite) {
      const [from, to] = rule.rewrite;
      return forward(req, res, req.url.replaceAll(from, to));
    }
    if (rule.json !== undefined) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify(rule.json));
    }
    res.writeHead(rule.status, {
      "content-type": rule.contentType ?? "application/json",
    });
    res.end(rule.body ?? JSON.stringify({ detail: `injected ${rule.status}` }));
  })
  .listen(port, "127.0.0.1", () => {
    console.log(`fault proxy on :${port} -> ${upstream}`);
  });
