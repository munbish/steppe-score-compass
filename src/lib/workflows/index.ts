import { defineSchedule, hourly, registerWorkflows } from '@lovable.dev/workflows-sdk';
import { paidReportRecovery } from './paid-report-recovery';

export default registerWorkflows({
  workflows: [paidReportRecovery],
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