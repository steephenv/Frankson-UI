const { API_BASE_URL } = window.APP_CONFIG;
let csrfToken = '';

export class ApiError extends Error {
  constructor(message, { status = 0, errors = [] } = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export const setCsrfToken = (token) => { csrfToken = token; };

async function send(endpoint, { body, timeout = 60_000, headers, ...options } = {}) {
  const isForm = body instanceof FormData;
  const isAdmin = endpoint.startsWith('/admin');
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      credentials: isAdmin ? 'include' : 'omit',
      headers: {
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
        ...(isAdmin && csrfToken && { 'X-CSRF-Token': csrfToken }),
        ...headers,
      },
      body: body && !isForm ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new ApiError('We could not reach the server. Please check your connection and try again.');
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    throw new ApiError(problem.message || 'Something went wrong. Please try again.', { status: response.status, errors: problem.errors });
  }
  return response;
}

/** Every request to the backend goes through here. Resolves to { data, meta, message }. */
export async function apiRequest(endpoint, options) {
  return (await send(endpoint, options)).json();
}
