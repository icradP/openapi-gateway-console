import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig, maskSecret, normalizeBaseUrl, parseEnvFile } from "../src/config.js";

test("normalizeBaseUrl appends /v1 once", () => {
  assert.equal(normalizeBaseUrl("https://example.com"), "https://example.com/v1");
  assert.equal(normalizeBaseUrl("https://example.com/v1/"), "https://example.com/v1");
  assert.equal(normalizeBaseUrl(""), "https://api.openai.com/v1");
});

test("parseEnvFile ignores comments and strips quotes", () => {
  const parsed = parseEnvFile(`
    # comment
    OPENAI_BASE_URL="https://gateway.example.net/v1"
    DEFAULT_MODEL='gpt-6.2-sol'
  `);
  assert.equal(parsed.OPENAI_BASE_URL, "https://gateway.example.net/v1");
  assert.equal(parsed.DEFAULT_MODEL, "gpt-6.2-sol");
});

test("maskSecret redacts middle characters", () => {
  assert.equal(maskSecret(""), "");
  assert.equal(maskSecret("short"), "****");
  assert.equal(maskSecret("sk-1234567890abcdef"), "sk-123…cdef");
});

test("loadConfig respects explicit overrides", () => {
  const cfg = loadConfig({
    PORT: "9090",
    OPENAI_BASE_URL: "https://api.example.org",
    OPENAI_API_KEY: "sk-test-key-1234567890",
    DEFAULT_MODEL: "gpt-6.2-astra",
  });
  assert.equal(cfg.port, 9090);
  assert.equal(cfg.baseUrl, "https://api.example.org/v1");
  assert.equal(cfg.apiKey, "sk-test-key-1234567890");
  assert.equal(cfg.defaultModel, "gpt-6.2-astra");
});
