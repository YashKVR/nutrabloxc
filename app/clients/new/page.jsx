import Link from 'next/link';
import { ClientForm } from '@/components/client-form';
import { Card, CardContent } from '@/components/ui/card';

export default function NewClientPage() {
  return (
    <div className="grid gap-6">
      <div>
        <Link href="/" className="text-sm text-primary">
          All clients
        </Link>
        <h1 className="mt-2 font-serif text-4xl text-ink">New client</h1>
        <p className="mt-2 text-sm text-muted">Add the details you want to keep on file.</p>
      </div>
      <Card>
        <CardContent>
          <ClientForm mode="create" action="/api/clients" />
        </CardContent>
      </Card>
    </div>
  );
}
