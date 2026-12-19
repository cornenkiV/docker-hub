import { healthResponseSchema } from '@docker-hub/contracts';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api/client';

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => apiRequest('/health', { schema: healthResponseSchema, signal }),
  });
}
