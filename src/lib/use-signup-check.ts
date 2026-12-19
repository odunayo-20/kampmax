import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';

type Fields = Partial<Record<'email' | 'phone' | 'referralCode', string>>;
type Reply = { errors: Fields };
type Result = { key: string; errors: Fields; unavailable: boolean };

export function useSignupCheck({ email, phone, referralCode }: Fields) {
  const key = JSON.stringify({ email, phone, referralCode });
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    if (key === '{}') return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await apiClient.post<Fields, Reply>(
          '/auth/signup-check', JSON.parse(key),
        );
        if (current) setResult({ key, errors: data?.errors ?? {}, unavailable: !!error || !data?.errors });
      } catch {
        if (current) setResult({ key, errors: {}, unavailable: true });
      }
    }, 650);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key]);

  if (key === '{}') return { errors: {} as Fields, message: '' };
  if (result?.key !== key) return { errors: {} as Fields, message: 'Checking signup details?' };
  return {
    errors: result.errors,
    message: result.unavailable ? 'Live checks unavailable. You can still submit for verification.' : '',
  };
}
