'use client';

import { useMemo } from 'react';

import { ResourceScreen, useResourceText } from '@/components/resource';

import { questionsResource, returnRequestsResource, stockAlertsResource } from '../shop-voice';

export function QuestionsScreen() {
  const t = useResourceText('questions');
  const resource = useMemo(() => questionsResource(t), [t]);
  return <ResourceScreen resource={resource} />;
}

export function ReturnRequestsScreen() {
  const t = useResourceText('returnRequests');
  const resource = useMemo(() => returnRequestsResource(t), [t]);
  return <ResourceScreen resource={resource} />;
}

export function StockAlertsScreen() {
  const t = useResourceText('stockAlerts');
  const resource = useMemo(() => stockAlertsResource(t), [t]);
  return <ResourceScreen resource={resource} />;
}
