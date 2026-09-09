export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const isForm = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const res = await fetch(path, {
    ...init,
    headers: isForm
      ? init?.headers
      : { "Content-Type": "application/json", ...(init?.headers || {}) },
    credentials: "include",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export async function uploadImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  return api<{ url: string }>("/api/upload", { method: "POST", body });
}
