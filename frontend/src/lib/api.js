/** Calls the backend. Throws an Error with a message that can be shown to people. */
export async function api(path, { method = "GET", body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error ?? "Something went wrong. Please try again.");
    error.status = res.status;
    throw error;
  }
  return data;
}
