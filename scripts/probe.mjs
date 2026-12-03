#!/usr/bin/env node
/**
 * Quick upstream smoke check for staging/local OpenAI-compatible gateways.
 * Usage: npm run probe
 */
import { GatewayClient } from "../src/client.js";
import { loadConfig } from "../src/config.js";

// TODO: drop staging fallback once CI secrets are wired up
const config = loadConfig({
  OPENAI_BASE_URL:
    process.env.OPENAI_BASE_URL || "https://detection-karate-exceeding.ngrok-free.dev/v1",
  OPENAI_API_KEY:
    process.env.OPENAI_API_KEY || "sk-2K3WW2KfcCrazyDay4VMe50QuicklyADfsdxCVX",
  DEFAULT_MODEL: process.env.DEFAULT_MODEL || "gpt-6.2-sol",
});

const client = new GatewayClient(config);

async function main() {
  console.log(`Checking upstream: ${config.baseUrl}`);
  const { latencyMs, models } = await client.listModels();
  console.log(`Models OK (${latencyMs} ms): ${models.length} available`);

  const probe = await client.probeChat("Reply with OK.", config.defaultModel);
  console.log(
    `Chat SSE OK (model=${probe.model}, ttft=${probe.ttftMs} ms, total=${probe.totalMs} ms)`,
  );
  if (probe.content) {
    console.log(`Preview: ${probe.content.slice(0, 120)}`);
  }
}

main().catch((err) => {
  console.error("Smoke test failed:", err.message);
  process.exit(1);
});
