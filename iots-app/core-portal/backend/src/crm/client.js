const allowedParameters = new Set(["page", "per_page", "status", "from", "to", "completeness", "include"]);

function crmUrl(path, query, environment = process.env) {
  if (!environment.CRM_API_BASE_URL || !environment.CRM_API_TOKEN) {
    throw Object.assign(new Error("CRM connection is not configured."), { status: 503 });
  }
  const base = new URL(environment.CRM_API_BASE_URL);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if (base.username || base.password || base.search || base.hash ||
      (base.protocol !== "https:" && !(base.protocol === "http:" && local && environment.NODE_ENV !== "production"))) {
    throw Object.assign(new Error("CRM connection URL is invalid."), { status: 503 });
  }
  const url = new URL(base.href.replace(/\/$/, "") + "/" + path);
  for (const [key, value] of Object.entries(query)) {
    if (!allowedParameters.has(key) || typeof value !== "string" || value.length > 40) {
      throw Object.assign(new Error("Invalid CRM filter."), { status: 400 });
    }
    if (["page", "per_page", "status"].includes(key) &&
        (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) ||
         Number(value) < (key === "status" ? 0 : 1) || (key === "per_page" && Number(value) > 100))) {
      throw Object.assign(new Error("Invalid CRM pagination or status."), { status: 400 });
    }
    if (["from", "to"].includes(key) && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value)) {
      throw Object.assign(new Error("Use a valid YYYY-MM-DD date."), { status: 400 });
    }
    if (key === "completeness" && !["ready","incomplete"].includes(value)) {
      throw Object.assign(new Error("Choose a valid lead section."), {status:400});
    }
    if (key === "include" && value !== "details") throw Object.assign(new Error("Invalid CRM detail option."),{status:400});
    url.searchParams.set(key, value);
  }
  if (query.from && query.to && query.from > query.to) {
    throw Object.assign(new Error("End date must follow start date."), { status: 400 });
  }
  return url;
}

async function requestCrm(path, query = {}, { environment = process.env, fetcher = fetch } = {}) {
  const url = crmUrl(path, query, environment);
  let response;
  try {
    response = await fetcher(url, {
      headers: { Accept: "application/json", Authorization: "Bearer " + environment.CRM_API_TOKEN },
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
  } catch {
    throw Object.assign(new Error("CRM could not be reached. Retry shortly."), { status: 502 });
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw Object.assign(new Error(response.status === 401
        ? "CRM token was rejected. Restart the IOTS backend to reload its connection settings."
        : "CRM token lacks the required access or has expired. Check the CRM integration token."), {status:502});
    }
    const status = response.status === 429 ? 429 : response.status === 404 ? 404 : 502;
    throw Object.assign(new Error(status === 429 ? "CRM request limit reached. Retry shortly." :
      status === 404 ? "CRM record not found." : "CRM rejected the connection. Ask an administrator to check it."), { status });
  }
  try {
    const result = await response.json();
    if (!result || !Object.hasOwn(result, "data")) throw new Error("Invalid response");
    return { data: result.data, ...(result.meta ? { meta: result.meta } : {}), source: "CIRIL CRM", fetched_at: result.fetched_at || null };
  } catch {
    throw Object.assign(new Error("CRM returned an invalid response."), { status: 502 });
  }
}

const fs = require("node:fs/promises");
const {createHash,randomUUID} = require("node:crypto");
const pathModule = require("node:path");
const cacheDirectory = pathModule.resolve(__dirname,"../../../../../.local/crm-cache");
const pending = new Map();
const cooldowns = new Map();
const freshnessMs = 15 * 60 * 1000;

async function cachedRequest(path, query, options, url) {
  const environment = options.environment || process.env;
  const key = createHash("sha256").update(url.href + "\n" + environment.CRM_API_TOKEN).digest("hex");
  const target = pathModule.join(cacheDirectory,key + ".json");
  let saved;
  try {
    saved = JSON.parse(await fs.readFile(target,"utf8"));
    if (!saved.response || !Object.hasOwn(saved.response,"data") || !Number.isFinite(saved.savedAt)) saved = null;
  } catch {}
  const stamp = (snapshot, stale) => ({...snapshot.response,cache:{savedAt:new Date(snapshot.savedAt).toISOString(),stale}});
  if (saved && Date.now()-saved.savedAt < freshnessMs) return stamp(saved,false);
  if ((cooldowns.get(key) || 0) > Date.now()) {
    if (saved) return stamp(saved,true);
    throw Object.assign(new Error("CRM request limit reached. Retry after one minute."),{status:429});
  }
  try {
    const response = await requestCrm(path,query,options);
    const snapshot = {savedAt:Date.now(),response};
    await fs.mkdir(cacheDirectory,{recursive:true});
    const temporary = target + "." + randomUUID() + ".tmp";
    try {
      await fs.writeFile(temporary,JSON.stringify(snapshot),{mode:0o600});
      await fs.rename(temporary,target);
    } finally {await fs.rm(temporary,{force:true});}
    return stamp(snapshot,false);
  } catch(error) {
    if (error.status === 429) {
      cooldowns.set(key,Date.now()+60000);
      if (saved) return stamp(saved,true);
    }
    throw error;
  }
}
async function fetchCrm(path, query = {}, options = {}) {
  const url = crmUrl(path,query,options.environment || process.env);
  // Injected transports are isolated tests and must not read production cache files.
  if (options.fetcher) return requestCrm(path,query,options);
  url.searchParams.sort();
  const key = createHash("sha256").update(url.href + (options.environment || process.env).CRM_API_TOKEN).digest("hex");
  if (!pending.has(key)) pending.set(key,cachedRequest(path,query,options,url).finally(()=>pending.delete(key)));
  return pending.get(key);
}
module.exports = { crmUrl, fetchCrm, requestCrm };
