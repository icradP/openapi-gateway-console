const $ = (id) => document.getElementById(id);

async function loadHealth() {
  const res = await fetch("/api/health");
  const data = await res.json();
  $("profile-tag").textContent = data.profile || "default";
  $("upstream").textContent = data.upstream || "—";
  $("default-model").textContent = data.default_model || "—";
  $("key-preview").textContent = data.key_preview || "(unset)";
}

async function loadModels() {
  const btn = $("refresh-models");
  btn.disabled = true;
  $("models-status").textContent = "拉取中…";
  try {
    const res = await fetch("/api/models");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    $("model-count").textContent = `${data.models.length} models · ${data.latencyMs} ms`;
    $("models-status").textContent = "已更新";
    $("model-list").replaceChildren(
      ...data.models.map((m) => {
        const el = document.createElement("span");
        el.className = "chip";
        el.textContent = m.id;
        return el;
      }),
    );
  } catch (err) {
    $("models-status").textContent = err.message;
  } finally {
    btn.disabled = false;
  }
}

$("refresh-models").addEventListener("click", loadModels);

$("probe-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("probe-btn");
  btn.disabled = true;
  $("probe-output").textContent = "请求中…";
  try {
    const res = await fetch("/api/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: $("probe-prompt").value.trim() || "ping" }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    $("probe-output").textContent =
      `model: ${data.model}\nttft: ${data.ttftMs} ms | total: ${data.totalMs} ms\n\n${data.content || "(empty)"}`;
  } catch (err) {
    $("probe-output").textContent = `ERROR: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});

loadHealth().catch(() => {});
