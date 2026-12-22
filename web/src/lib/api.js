const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields ?? {};
  }
}

// Token de la sesión actual (lo setea AuthProvider). Va en todos los pedidos.
let authToken = null;
export const setAuthToken = (t) => {
  authToken = t || null;
};

export async function request(path, { method = 'GET', body, token = authToken, signal } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      signal,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Algo salió mal', data?.fields);
  return data;
}

// Sube una foto ya comprimida y devuelve su dirección, lista para guardar en el producto
export async function uploadImage(blob) {
  let res;
  try {
    res = await fetch(`${BASE}/admin/images`, {
      method: 'POST',
      headers: { 'Content-Type': blob.type, ...(authToken && { Authorization: `Bearer ${authToken}` }) },
      body: blob,
    });
  } catch {
    throw new ApiError(0, 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'No pudimos subir la foto');
  return `${BASE}/images/${data.id}`;
}

export const api = {
  products: (params = {}) => request(`/products?${new URLSearchParams(params)}`),
  product: (id) => request(`/products/${id}`),
  tradeModels: (deviceType) => request(deviceType ? `/trade-models?deviceType=${deviceType}` : '/trade-models'),
  quoteRules: () => request('/quote/rules'),
  createInquiry: (body) => request('/inquiries', { method: 'POST', body }),
  categories: () => request('/categories'),
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  updateMe: (body) => request('/auth/me', { method: 'PATCH', body }),
  history: () => request('/auth/me/history'),
};
