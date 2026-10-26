import client from "./client";
import type {
  Appointment,
  Availability,
  BookAppointmentPayload,
  PaginatedResponse,
  ScheduleBlock,
  TimeOff,
  Veterinarian,
} from "@/types";

const BASE = "/appointments";

export const appointmentsApi = {
  // Public
  listVets: () => client.get<Veterinarian[]>(`${BASE}/veterinarians`),
  getVet: (id: string) => client.get<Veterinarian>(`${BASE}/veterinarians/${id}`),
  availability: (vetId: string, from: string, to: string) =>
    client.get<Availability>(`${BASE}/veterinarians/${vetId}/availability`, {
      params: { from, to },
    }),

  // Client
  book: (data: BookAppointmentPayload) => client.post<Appointment>(BASE, data),
  mine: (scope: "upcoming" | "past", page = 1) =>
    client.get<PaginatedResponse<Appointment>>(`${BASE}/mine`, { params: { scope, page } }),
  get: (id: string) => client.get<Appointment>(`${BASE}/${id}`),
  cancel: (id: string, reason?: string) =>
    client.post<Appointment>(`${BASE}/${id}/cancel`, { reason: reason || null }),
  reschedule: (id: string, start_at: string, vet_id?: string) =>
    client.post<Appointment>(`${BASE}/${id}/reschedule`, { start_at, ...(vet_id ? { vet_id } : {}) }),
};

export const vetAdminApi = {
  listAppointments: (params: Record<string, unknown>) =>
    client.get<PaginatedResponse<Appointment>>(`${BASE}/admin/appointments`, { params }),
  updateAppointment: (id: string, data: { status?: string; admin_notes?: string | null }) =>
    client.put<Appointment>(`${BASE}/admin/appointments/${id}`, data),
  cancelAppointment: (id: string, reason?: string) =>
    client.post<Appointment>(`${BASE}/admin/appointments/${id}/cancel`, { reason: reason || null }),

  listVets: () => client.get<Veterinarian[]>(`${BASE}/admin/veterinarians`),
  getVet: (id: string) => client.get<Veterinarian>(`${BASE}/admin/veterinarians/${id}`),
  createVet: (data: Record<string, unknown>) =>
    client.post<Veterinarian>(`${BASE}/admin/veterinarians`, data),
  updateVet: (id: string, data: Record<string, unknown>) =>
    client.put<Veterinarian>(`${BASE}/admin/veterinarians/${id}`, data),
  deleteVet: (id: string) => client.delete(`${BASE}/admin/veterinarians/${id}`),
  grantAccess: (id: string, email: string, password?: string) =>
    client.put<Veterinarian>(`${BASE}/admin/veterinarians/${id}/access`, { email, ...(password ? { password } : {}) }),
  revokeAccess: (id: string) => client.delete<Veterinarian>(`${BASE}/admin/veterinarians/${id}/access`),
  setVetActive: (id: string, is_active: boolean) =>
    client.put<Veterinarian>(`${BASE}/admin/veterinarians/${id}/active`, { is_active }),
  replaceSchedule: (id: string, blocks: ScheduleBlock[]) =>
    client.put<Veterinarian>(`${BASE}/admin/veterinarians/${id}/schedule`, blocks),
  listTimeOff: (id: string) => client.get<TimeOff[]>(`${BASE}/admin/veterinarians/${id}/time-off`),
  addTimeOff: (id: string, data: { start_at: string; end_at: string; reason?: string }) =>
    client.post<TimeOff>(`${BASE}/admin/veterinarians/${id}/time-off`, data),
  deleteTimeOff: (timeOffId: string) => client.delete(`${BASE}/admin/time-off/${timeOffId}`),
};
