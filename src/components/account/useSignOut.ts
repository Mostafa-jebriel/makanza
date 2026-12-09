'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { useApp } from '@/components/providers/AppProvider';

/** Sign out, go back to the home page and confirm with a toast. */
export function useSignOut() {
  const { i18n, signOut, toast } = useApp();
  const router = useRouter();
  return useCallback(() => {
    router.push(i18n.href('/'));
    void signOut().then(() => toast(i18n.t('Signed out', 'خرجت من حسابك'), 'logout'));
  }, [router, i18n, signOut, toast]);
}
