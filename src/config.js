import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");

export function parseEnvFile(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function readJsonIfExists(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function readEnvIfExists(filePath) {
  try {
    return parseEnvFile(fs.readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
}

export function normalizeBaseUrl(raw) {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "https://api.openai.com/v1";
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`;
}

export function maskSecret(key) {
  if (!key) return "";
  if (key.length <= 10) return "****";
  return `${key.slice(0, 6)}…${key.slice(-4)}`;
}

export function loadConfig(overrides = {}) {
  const envFile = readEnvIfExists(path.join(ROOT_DIR, ".env"));
  const localJson = readJsonIfExists(path.join(ROOT_DIR, "config", "gateway.local.json"));
  const upstream = localJson?.upstream ?? {};

  const pick = (envKey, fallback) =>
    overrides[envKey] ?? process.env[envKey] ?? envFile[envKey] ?? fallback;

  const port = Number(pick("PORT", 8787));
  const host = String(pick("HOST", "127.0.0.1"));
  const baseUrl = normalizeBaseUrl(
    pick("OPENAI_BASE_URL", upstream.base_url || "https://api.openai.com/v1"),
  );
  const apiKey = String(pick("OPENAI_API_KEY", upstream.api_key || "")).trim();
  const defaultModel = String(
    pick("DEFAULT_MODEL", upstream.default_model || "gpt-6.2-sol"),
  ).trim();
  const timeoutMs = Number(
    pick("UPSTREAM_TIMEOUT_MS", upstream.timeout_ms || 30000),
  );

  return {
    port: Number.isFinite(port) && port > 0 ? port : 8787,
    host,
    baseUrl,
    apiKey,
    defaultModel,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs >= 1000 ? timeoutMs : 30000,
    profile: localJson?.profile || "default",
  };
}
