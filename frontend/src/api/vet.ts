import client from "./client";
import type {
  PaginatedResponse,
  Pet,
  Vaccination,
  VaccinationInput,
  Veterinarian,
  VetAppointment,
  VetPatientDetail,
} from "@/types";

const BASE = "/vet";

/** Vet panel (role "vet"): own agenda and patients only. */
export const vetApi = {
  me: () => client.get<Veterinarian>(`${BASE}/me`),
  agenda: (scope: "upcoming" | "past", page = 1) =>
    client.get<PaginatedResponse<VetAppointment>>(`${BASE}/agenda`, { params: { scope, page, per_page: 50 } }),
  closeAppointment: (id: string, status: "completed" | "no_show") =>
    client.put<VetAppointment>(`${BASE}/appointments/${id}`, { status }),
  createProfile: (appointmentId: string) => client.post<Pet>(`${BASE}/appointments/${appointmentId}/pet`),
  patients: () => client.get<Pet[]>(`${BASE}/patients`),
  patient: (petId: string) => client.get<VetPatientDetail>(`${BASE}/patients/${petId}`),
  addVaccination: (petId: string, data: VaccinationInput) =>
    client.post<Vaccination>(`${BASE}/patients/${petId}/vaccinations`, data),
  updateVaccination: (id: string, data: VaccinationInput) => client.put<Vaccination>(`${BASE}/vaccinations/${id}`, data),
  deleteVaccination: (id: string) => client.delete(`${BASE}/vaccinations/${id}`),
};
