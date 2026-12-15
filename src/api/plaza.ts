import { api } from '@/api/client';
import type { PlazaSnapshot } from '@/types/socket';

export function fetchPlazaSnapshot(signal?: AbortSignal): Promise<PlazaSnapshot> {
  return api.get<PlazaSnapshot>('/api/plaza/participants', { signal });
}
