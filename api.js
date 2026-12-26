const DEFAULT_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

async function request(
  path,
  { baseUrl = DEFAULT_BASE_URL, method = "GET", body, role, userName } = {}
) {
  const cleanBase = String(baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const res = await fetch(`${cleanBase}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(role ? { "x-user-role": role } : {}),
      ...(userName ? { "x-user-name": userName } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: (baseUrl) => request("/health", { baseUrl }),
  bootstrap: (baseUrl) => request("/bootstrap", { baseUrl }),
  createRefund: (payload, ctx) =>
    request("/refunds", { ...ctx, method: "POST", body: payload }),
  decideRefund: (id, body, ctx) =>
    request(`/refunds/${id}/decision`, { ...ctx, method: "POST", body }),
  reEvaluateRefund: (id, ctx) =>
    request(`/refunds/${id}/re-evaluate`, { ...ctx, method: "POST" }),
  savePolicy: (body, ctx) =>
    request("/policy", { ...ctx, method: "PUT", body }),
  toggleKillSwitch: (automationPaused, ctx) =>
    request("/governance/kill-switch", {
      ...ctx,
      method: "POST",
      body: { automationPaused },
    }),
  runScenario: (scenarioId, ctx) =>
    request("/scenarios/run", { ...ctx, method: "POST", body: { scenarioId } }),
  runAllScenarios: (ctx) =>
    request("/scenarios/run", { ...ctx, method: "POST", body: { runAll: true } }),
};
