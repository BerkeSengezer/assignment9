const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');

let token = null;
let onUnauthorized = null;

export function setRequestSession(value, handler) {
  token = value;
  onUnauthorized = handler;
}

export async function request(path, { method = 'GET', body, signal, withTotal = false } = {}) {
  const sentToken = token;
  const headers = {};
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;
  const options = { method, signal, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${apiBase}/api${path}`, options);
  if (response.status === 401 && sentToken && sentToken === token) onUnauthorized?.();
  if (response.status === 204) return undefined;

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error.name === 'AbortError' || response.ok) throw error;
  }
  if (!response.ok) {
    const details = Array.isArray(data?.details) ? data.details : [];
    const error = new Error([data?.error ?? `Request failed (${response.status})`, ...details].join(' '));
    error.status = response.status;
    throw error;
  }
  if (withTotal) return { books: data, total: Number(response.headers.get('X-Total-Count') ?? data.length) };
  return data;
}
