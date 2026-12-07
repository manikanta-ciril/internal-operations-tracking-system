export async function collectionApi(path, body, base="/api/auth/crm/collections/") {
  const response = await fetch(base + path, {
    method:body ? "POST" : "GET",
    credentials:"same-origin",
    headers:body ? {"Content-Type":"application/json"} : {},
    body:body ? JSON.stringify(body) : undefined,
  });
  const value = await response.json();
  if (!response.ok) throw Object.assign(new Error(value.message || "Collections could not be loaded. Retry shortly."),{status:response.status});
  return value;
}
export const money = cents => cents === null || cents === undefined ? "Not set" :
  new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(cents/100);
