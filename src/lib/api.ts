import { auth } from './firebase.ts';

export class ApiError extends Error {
  status: number;
  conflict?: {
    id: number;
    projectTitle: string;
    startDate: string;
    endDate: string;
    memberName: string;
  } | null;

  constructor(
    message: string,
    status: number,
    conflict?: {
      id: number;
      projectTitle: string;
      startDate: string;
      endDate: string;
      memberName: string;
    } | null
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.conflict = conflict;
  }
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new ApiError('Please sign in to continue.', 401);
  }

  const token = await user.getIdToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      payload.error || `Request failed (${response.status})`,
      response.status,
      payload.conflict || null
    );
  }

  return payload as T;
}
