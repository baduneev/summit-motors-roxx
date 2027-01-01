export async function api<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const file = body instanceof File
  const res = await fetch('/api/admin/' + path, {
    method, cache: 'no-store', signal,
    headers: file || !body ? {} : { 'Content-Type': 'application/json' },
    body: file ? body : JSON.stringify(body),
  })
  if (res.status === 401 && path !== 'session') window.location.replace('/admin')
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Please try again.')
  return data
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again.'
}
