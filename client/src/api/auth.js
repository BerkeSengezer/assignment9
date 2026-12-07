import { request } from './request.js';

export function login(body) {
  return request('/auth/login', { method: 'POST', body });
}

export function register(body) {
  return request('/auth/register', { method: 'POST', body });
}

export function readCurrentUser(signal) {
  return request('/me', { signal });
}
