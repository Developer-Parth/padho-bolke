import http from "node:http";
import path from "node:path";
import { existsSync, readFileSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "127.0.0.1";
const transcribe = createRequire(import.meta.url)("./api/transcribe.js");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".woff2": "font/woff2"
};

function readEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const hit = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!hit || !hit[2]) continue;
    const value = /^(".*"|'.*')$/.test(hit[2]) ? hit[2].slice(1, -1) : hit[2];
    process.env[hit[1]] = value;
  }
}

function loadEnv() {
  readEnvFile(path.join(ROOT, ".env"));
  readEnvFile(path.join(ROOT, ".env.local"));
}

function shim(res) {
  return {
    code: 200,
    setHeader(name, value) { res.setHeader(name, value); },
    status(code) { this.code = code; return this; },
    json(body) {
      res.writeHead(this.code, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(body));
    },
    end(body) {
      res.writeHead(this.code);
      res.end(body || "");
    }
  };
}

function send(res, code, body) {
  res.writeHead(code, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://" + (req.headers.host || "localhost")).pathname);
  if (pathname === "/api/transcribe") return transcribe(req, shim(res));
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method Not Allowed");
  if (pathname.split("/").some((part) => part.startsWith("."))) return send(res, 404, "Not Found");
  let target = path.join(ROOT, pathname);
  if (!target.startsWith(ROOT)) return send(res, 403, "Forbidden");
  try {
    if (existsSync(target) && statSync(target).isDirectory()) target = path.join(target, "index.html");
    if (!existsSync(target)) return send(res, 404, "Not Found");
    const body = await readFile(target);
    res.writeHead(200, {
      "content-type": TYPES[path.extname(target).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch (error) {
    send(res, 500, "Server Error");
  }
});

loadEnv();
server.listen(PORT, HOST, () => {
  console.log("");
  console.log("Padho Bolke dev server");
  console.log("  landing:    http://" + HOST + ":" + PORT + "/");
  console.log("  app:        http://" + HOST + ":" + PORT + "/app/");
  console.log("  transcribe: " + (process.env.KALPNA_API_KEY ? "KALPNA_API_KEY loaded from .env.local or .env" : "KALPNA_API_KEY missing in .env.local and .env"));
  console.log("");
});
