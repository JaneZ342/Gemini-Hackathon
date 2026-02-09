const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "";
const API_BASE_URL = RAW_API_BASE_URL.trim().replace(/\/+$/, "");

async function parseErrorBody(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") || "";
  try {
    if (contentType.includes("application/json")) {
      const data = await response.json();
      if (data && typeof data === "object") {
        const msg = (data as any).detail || (data as any).message;
        if (typeof msg === "string" && msg.trim()) return msg;
      }
      return JSON.stringify(data);
    }
    const text = await response.text();
    return text.slice(0, 300);
  } catch {
    return "";
  }
}

export async function apiPost<T>(path: string, payload: unknown): Promise<T> {
  const url = API_BASE_URL ? `${API_BASE_URL}${path}` : path;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const body = await parseErrorBody(response);
    throw new Error(
      body
        ? `Request failed (${response.status}): ${body}`
        : `Request failed: ${response.status}`
    );
  }
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await response.text();
    throw new Error(`Expected JSON but got: ${text.slice(0, 120)}`);
  }
  return response.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const url = API_BASE_URL ? `${API_BASE_URL}${path}` : path;
  const response = await fetch(url);
  if (!response.ok) {
    const body = await parseErrorBody(response);
    throw new Error(
      body
        ? `Request failed (${response.status}): ${body}`
        : `Request failed: ${response.status}`
    );
  }
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await response.text();
    throw new Error(`Expected JSON but got: ${text.slice(0, 120)}`);
  }
  return response.json() as Promise<T>;
}
