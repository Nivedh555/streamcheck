// Shared by chat and the dashboard within this page only. Reloading clears reports.
export const reports = [];
export function rememberReport(report) {
  reports.unshift(report);
  if (reports.length > 5) reports.pop();
}
