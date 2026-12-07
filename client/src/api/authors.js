import { request } from './request.js';

export function listAuthors(signal) {
  return request('/authors', { signal });
}

export function createAuthor(body) {
  return request('/authors', { method: 'POST', body });
}

export function deleteAuthor(id) {
  return request(`/authors/${id}`, { method: 'DELETE' });
}

export function editAuthor(id, body) {
  return request(`/authors/${id}`, { method: 'PATCH', body });
}
