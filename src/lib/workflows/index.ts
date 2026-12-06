import { defineSchedule, hourly, registerWorkflows } from '@lovable.dev/workflows-sdk';
import { paidReportRecovery } from './paid-report-recovery';
import { quickReportDelivery } from './quick-report-delivery';
import { quickReportEmail } from './quick-report-email';

export default registerWorkflows({
  workflows: [paidReportRecovery, quickReportDelivery, quickReportEmail],
  triggers: [defineSchedule({
    id: 'hourly-paid-report-recovery',
    workflow: paidReportRecovery,
    cadence: hourly(),
    timeZone: 'UTC',
    input: {},
    overlapPolicy: 'skip',
    enabled: true,
  })],
});