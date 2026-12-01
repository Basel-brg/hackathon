export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function extractErrorMessage(parsed: unknown): string | null {
  if (typeof parsed !== "object" || parsed === null) {
    return null;
  }
  if ("error" in parsed && typeof parsed.error === "string" && parsed.error.length > 0) {
    return parsed.error;
  }
  if ("message" in parsed && typeof parsed.message === "string" && parsed.message.length > 0) {
    return parsed.message;
  }
  return null;
}

export async function fetchJson<T>(
  path: string,
  options?: RequestInit & { token?: string | null },
): Promise<T> {
  const { token, headers: initHeaders, ...rest } = options ?? {};
  const headers = new Headers(initHeaders);

  if (
    !headers.has("Content-Type") &&
    rest.body !== undefined &&
    !(rest.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...rest,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const text = await res.text();
      if (text.length > 0) {
        const parsed: unknown = JSON.parse(text);
        const extracted = extractErrorMessage(parsed);
        if (extracted !== null) {
          message = extracted;
        }
      }
    } catch {
      // Keep fallback message when response body is not JSON
    }
    throw new ApiError(res.status, message);
  }

  return res.json();
}
