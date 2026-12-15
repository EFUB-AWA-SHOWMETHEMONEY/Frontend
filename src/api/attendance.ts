import { api } from '@/api/client';
import type { AttendanceResponse } from '@/types/attendance';

export function claimAttendance(): Promise<AttendanceResponse> {
  return api.post<AttendanceResponse>('/api/attendance');
}
