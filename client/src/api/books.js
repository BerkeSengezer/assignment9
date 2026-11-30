import { request } from './request.js';

export function listBooks(filters, signal) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value !== '') query.set(name, value);
  }
  return request(`/books?${query.toString()}`, { signal, withTotal: true });
}

export function readStats(signal) {
  return request('/stats', { signal });
}

export function createBook(body) {
  return request('/books', { method: 'POST', body });
}

export function replaceBook(id, body) {
  return request(`/books/${id}`, { method: 'PUT', body });
}

export function editBook(id, body) {
  return request(`/books/${id}`, { method: 'PATCH', body });
}

export function deleteBook(id) {
  return request(`/books/${id}`, { method: 'DELETE' });
}
