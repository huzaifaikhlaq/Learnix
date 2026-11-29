import { Suspense } from 'react';
import { LoadingSkeleton } from '@/components/shared/states';
import { CheckoutSuccessView } from '@/features/billing/checkout-success-view';

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={2} />}>
      <CheckoutSuccessView />
    </Suspense>
  );
}
