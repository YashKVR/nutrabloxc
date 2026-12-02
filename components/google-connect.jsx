import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * @param {{ title: string, message?: string, action?: import('react').ReactNode }} props
 */
export function Notice({ title, message, action }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {message ? (
          <p role="alert" className="text-sm text-ink">
            {message}
          </p>
        ) : (
          <p className="text-sm text-muted">
            Client records stay in your private spreadsheet. Reports and photos stay in your Drive
            folder.
          </p>
        )}
        {action}
      </CardContent>
    </Card>
  );
}

export function GoogleConnect({ message = '' }) {
  return (
    <Notice
      title="Connect Google"
      message={message}
      action={
        <Button asChild className="w-fit">
          <a href="/api/google/start">Connect Google</a>
        </Button>
      }
    />
  );
}
