import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { ROOT_DIR, loadConfig, maskSecret } from "./config.js";
import { GatewayClient } from "./client.js";

const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

export function createGatewayServer(config = loadConfig()) {
  const client = new GatewayClient(config);
  const recentLogs = [];

  function pushLog(entry) {
    recentLogs.unshift(entry);
    if (recentLogs.length > 50) recentLogs.length = 50;
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, {
        status: "ok",
        profile: config.profile,
        upstream: config.baseUrl,
        default_model: config.defaultModel,
        key_preview: maskSecret(config.apiKey),
        recent_count: recentLogs.length,
      });
    }

    if (req.method === "GET" && url.pathname === "/api/logs") {
      return sendJson(res, 200, { items: recentLogs });
    }

    if (req.method === "GET" && url.pathname === "/api/models") {
      try {
        const result = await client.listModels();
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 502, { error: err.message });
      }
    }

    if (req.method === "POST" && url.pathname === "/api/probe") {
      try {
        const raw = await readBody(req);
        const body = raw.length ? JSON.parse(raw.toString("utf8")) : {};
        const result = await client.probeChat(
          body.prompt || "ping",
          body.model || config.defaultModel,
        );
        pushLog({
          time: new Date().toISOString(),
          method: "POST",
          path: "/v1/chat/completions",
          model: result.model,
          status: 200,
          ttftMs: result.ttftMs,
          totalMs: result.totalMs,
        });
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 502, { error: err.message });
      }
    }

    if (url.pathname.startsWith("/v1/")) {
      const started = performance.now();
      const targetUrl = `${config.baseUrl}${url.pathname.slice(3)}${url.search}`;
      try {
        const body = req.method === "GET" || req.method === "HEAD" ? undefined : await readBody(req);
        const upstreamRes = await fetch(targetUrl, {
          method: req.method,
          headers: {
            "Content-Type": req.headers["content-type"] || "application/json",
            Authorization: req.headers.authorization || `Bearer ${config.apiKey}`,
          },
          body,
          signal: AbortSignal.timeout(config.timeoutMs),
        });

        const forwardHeaders = {};
        for (const [k, v] of upstreamRes.headers.entries()) {
          if (k === "content-type" || k === "cache-control" || k === "x-request-id") {
            forwardHeaders[k] = v;
          }
        }
        res.writeHead(upstreamRes.status, forwardHeaders);
        if (upstreamRes.body) {
          Readable.fromWeb(upstreamRes.body).pipe(res);
        } else {
          res.end();
        }
        pushLog({
          time: new Date().toISOString(),
          method: req.method,
          path: url.pathname,
          status: upstreamRes.status,
          totalMs: Math.round(performance.now() - started),
        });
      } catch (err) {
        sendJson(res, 502, { error: { message: err.message, type: "gateway_error" } });
      }
      return;
    }

    // Static assets for console UI
    const relPath = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
    const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(PUBLIC_DIR, safePath);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT_DIR, "src", "server.js")) {
  const config = loadConfig();
  const server = createGatewayServer(config);
  server.listen(config.port, config.host, () => {
    console.log(
      `[gateway] listening on http://${config.host}:${config.port} -> ${config.baseUrl} (${config.defaultModel})`,
    );
  });
}
