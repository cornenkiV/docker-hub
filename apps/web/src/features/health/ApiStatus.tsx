import { Badge } from '@/components/ui/badge';
import { useHealth } from './useHealth';

export function ApiStatus() {
  const { data, isPending, isError } = useHealth();

  if (isPending) {
    return <Badge variant="outline">API: checking</Badge>;
  }

  if (isError) {
    return <Badge variant="destructive">API unavailable</Badge>;
  }

  return (
    <Badge variant="secondary">
      API {data.status} · {data.version}
    </Badge>
  );
}
