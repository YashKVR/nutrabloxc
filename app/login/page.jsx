import { LoginForm } from '@/components/login-form';
import { Card, CardContent } from '@/components/ui/card';

export default function LoginPage() {
  return (
    <div className="mx-auto grid w-full max-w-md gap-6">
      <div>
        <h1 className="font-serif text-4xl text-ink">Sign in</h1>
        <p className="mt-2 text-sm text-muted">Enter the password to open your client records.</p>
      </div>
      <Card>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </div>
  );
}
