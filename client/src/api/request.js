const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

export async function request(path, { method = 'GET', body, signal, withTotal = false } = {}) {
  const options = { method, signal };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${apiBase}/api${path}`, options);
  if (response.status === 204) return undefined;

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error.name === 'AbortError' || response.ok) throw error;
  }
  if (!response.ok) {
    const details = Array.isArray(data?.details) ? data.details : [];
    throw new Error([data?.error ?? `Request failed (${response.status})`, ...details].join(' '));
  }
  if (withTotal) return { books: data, total: Number(response.headers.get('X-Total-Count') ?? data.length) };
  return data;
}
