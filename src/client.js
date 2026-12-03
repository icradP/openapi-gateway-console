export class GatewayClient {
  constructor(config) {
    this.config = config;
  }

  headers(extra = {}) {
    const out = {
      "Content-Type": "application/json",
      ...extra,
    };
    if (this.config.apiKey) {
      out.Authorization = `Bearer ${this.config.apiKey}`;
    }
    return out;
  }

  async listModels() {
    const started = performance.now();
    const res = await fetch(`${this.config.baseUrl}/models`, {
      method: "GET",
      headers: this.headers(),
      signal: AbortSignal.timeout(this.config.timeoutMs),
    });
    const latencyMs = Math.round(performance.now() - started);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body?.error?.message || `Upstream HTTP ${res.status}`);
    }
    return {
      latencyMs,
      models: Array.isArray(body.data) ? body.data : [],
    };
  }

  async probeChat(prompt = "ping", model = this.config.defaultModel) {
    const started = performance.now();
    const res = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        stream: true,
        stream_options: { include_usage: true },
      }),
      signal: AbortSignal.timeout(this.config.timeoutMs),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody?.error?.message || `Upstream HTTP ${res.status}`);
    }

    let ttftMs = null;
    let reasoning = "";
    let content = "";
    let usage = null;

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let idx;
        while ((idx = buffer.indexOf("\n\n")) !== -1) {
          const chunk = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          const dataLine = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          const payload = dataLine.slice(6).trim();
          if (payload === "[DONE]") continue;
          if (ttftMs === null) {
            ttftMs = Math.round(performance.now() - started);
          }
          const packet = JSON.parse(payload);
          const delta = packet.choices?.[0]?.delta;
          if (delta?.reasoning_content) reasoning += delta.reasoning_content;
          if (delta?.content) content += delta.content;
          if (packet.usage) usage = packet.usage;
        }
      }
    } finally {
      reader.releaseLock();
    }

    return {
      model,
      ttftMs: ttftMs ?? Math.round(performance.now() - started),
      totalMs: Math.round(performance.now() - started),
      reasoning,
      content,
      usage,
    };
  }
}
