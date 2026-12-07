async function waitForApi(url, child, { attempts = 60, delay = 250 } = {}) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (child.exitCode !== null) throw new Error("API exited before it became ready.");
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok && (await response.json()).ready === true) return;
    } catch { /* A new API process may still be connecting to its database. */ }
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw new Error("API did not become ready. Check backend output before starting the frontend.");
}
module.exports = { waitForApi };
