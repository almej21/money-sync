import { trackedOpenSupermarketsFetch } from "./openSupermarketsUsage.service.js";

const BASE = "https://data.openisraelisupermarkets.co.il";
let cachedSchema;
let schemaExpires = 0;
let pendingSchema;

export async function getExplorerOperations() {
  if (cachedSchema && Date.now() < schemaExpires) return cachedSchema;
  if (!pendingSchema) pendingSchema = (async () => {
    const response = await trackedOpenSupermarketsFetch(`${BASE}/openapi.json`, { signal: AbortSignal.timeout(10000), redirect: "error" });
    if (!response.ok) throw Object.assign(new Error("Could not load the supermarket API features"), { status: 502 });
    const spec = await response.json();
    const operations = Object.entries(spec.paths || {}).flatMap(([path, methods]) => {
      if (!methods.get || !/^\/(?:[a-zA-Z0-9_{}-]+\/?)*$/.test(path)) return [];
      const operation = methods.get;
      return [{ path, summary: operation.summary || path, description: operation.description || "", group: operation.tags?.[0] || "general", parameters: (operation.parameters || []).filter((p) => p.in === "query" || p.in === "path").map((p) => ({ name: p.name, in: p.in, required: Boolean(p.required), description: p.description || "", schema: p.schema || {} })) }];
    });
    if (!operations.length) throw Object.assign(new Error("The supermarket API returned an invalid feature list"), { status: 502 });
    cachedSchema = operations;
    schemaExpires = Date.now() + 60 * 60 * 1000;
    return operations;
  })().finally(() => { pendingSchema = null; });
  return pendingSchema;
}

export async function runExplorerOperation(path, values) {
  const operations = await getExplorerOperations();
  const operation = operations.find((item) => item.path === path);
  if (!operation || !values || typeof values !== "object" || Array.isArray(values)) throw Object.assign(new Error("Invalid feature or parameters"), { status: 400 });
  const names = new Set(operation.parameters.map((p) => p.name));
  if (Object.keys(values).some((key) => !names.has(key))) throw Object.assign(new Error("Unknown parameter"), { status: 400 });
  let resolved = operation.path;
  const query = new URLSearchParams();
  for (const parameter of operation.parameters) {
    const value = values[parameter.name];
    if (value == null || value === "") {
      if (parameter.required) throw Object.assign(new Error(`${parameter.name} is required`), { status: 400 });
      continue;
    }
    const parts = Array.isArray(value) ? value : [value];
    if (parts.length > 20 || parts.some((part) => typeof part !== "string" || part.length > 500)) throw Object.assign(new Error(`Invalid ${parameter.name}`), { status: 400 });
    if (parameter.in === "path") {
      if (parts.length !== 1 || parts[0] === "." || parts[0] === ".." || /[\\/]/.test(parts[0])) throw Object.assign(new Error(`Invalid ${parameter.name}`), { status: 400 });
      resolved = resolved.replace(`{${parameter.name}}`, encodeURIComponent(parts[0]));
    } else for (const part of parts) query.append(parameter.name, part);
  }
  if (/[{}]/.test(resolved)) throw Object.assign(new Error("Missing path parameter"), { status: 400 });
  const token = process.env.OPEN_SUPERMARKETS_API_TOKEN;
  if (!token) throw Object.assign(new Error("Store lookup API token is not configured"), { status: 503 });
  const url = new URL(resolved, BASE);
  url.search = query.toString();
  let response;
  try { response = await trackedOpenSupermarketsFetch(url, { headers: { Authorization: `Bearer ${token}`, accept: "application/json" }, signal: AbortSignal.timeout(15000), redirect: "error" }); }
  catch { throw Object.assign(new Error("The supermarket service is unavailable"), { status: 502 }); }
  let data;
  try { data = await response.json(); } catch { throw Object.assign(new Error("The supermarket service returned an invalid response"), { status: 502 }); }
  if (!response.ok) throw Object.assign(new Error(response.status === 429 ? "The supermarket service rate limit was reached" : `The supermarket service returned HTTP ${response.status}`), { status: response.status >= 400 && response.status < 500 ? response.status : 502 });
  return data;
}
