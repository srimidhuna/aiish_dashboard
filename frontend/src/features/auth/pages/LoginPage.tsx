import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { authService } from '../../../services/api';
import { useNavigate, Navigate } from 'react-router-dom';
import { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Eye, EyeOff } from 'lucide-react';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(4, 'Password must be at least 4 characters'),
  hospitalId: z.string().min(1, 'Out Reach Service / NBS Centre is required'),
});

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const { data: hospitals = [], isLoading: hospitalsLoading } = useQuery({
    queryKey: ['auth', 'hospitals'],
    queryFn: () => authService.listHospitals(),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', hospitalId: '' },
  });

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (data: z.infer<typeof schema>) => {
    try {
      setError('');
      await login(data.email, data.password, data.hospitalId);
      navigate('/dashboard');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md bg-card p-8 rounded-xl shadow-lg border border-border">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-primary mb-2">AIISH NHSMS</h1>
          <p className="text-muted-foreground text-sm">Sign in to your account</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-destructive/10 text-destructive text-sm rounded-md">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" autoComplete="off">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              {...register('email')}
              autoComplete="off"
              className="w-full p-2 rounded-md border border-input bg-background focus:ring-2 focus:ring-primary outline-none"
            />
            {errors.email && (
              <p className="text-destructive text-xs mt-1">{errors.email.message as string}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                autoComplete="new-password"
                className="w-full p-2 rounded-md border border-input bg-background focus:ring-2 focus:ring-primary outline-none pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-destructive text-xs mt-1">{errors.password.message as string}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Out Reach Service / NBS Centre *</label>
            <select
              {...register('hospitalId')}
              disabled={hospitalsLoading}
              className="w-full p-2 rounded-md border border-input bg-background focus:ring-2 focus:ring-primary outline-none"
            >
              <option value="">
                {hospitalsLoading ? 'Loading centres...' : '-- Select Hospital / Centre --'}
              </option>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                  {h.centreType ? ` (${h.centreType.toUpperCase()})` : ''}
                </option>
              ))}
            </select>
            {errors.hospitalId && (
              <p className="text-destructive text-xs mt-1">{errors.hospitalId.message as string}</p>
            )}
          </div>
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  );
}
