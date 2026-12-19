import { Container } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { Button } from '@/components/ui/button';
import { ApiStatus } from '@/features/health/ApiStatus';

export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2 font-heading font-semibold">
            <Container className="size-5" aria-hidden="true" />
            docker-hub
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="aria-[current=page]:bg-muted">
              <NavLink to="/" end>
                Home
              </NavLink>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t">
        <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between px-4 text-sm text-muted-foreground">
          docker-hub
          <ApiStatus />
        </div>
      </footer>
    </div>
  );
}
