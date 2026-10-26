import client from "./client";
import type { Appointment, Pet, PetInput, PetStatus, Vaccination } from "@/types";

const BASE = "/pets";

export const petsApi = {
  list: (status?: PetStatus) => client.get<Pet[]>(BASE, { params: { status } }),
  get: (id: string) => client.get<Pet>(`${BASE}/${id}`),
  create: (data: PetInput) => client.post<Pet>(BASE, data),
  update: (id: string, data: PetInput) => client.put<Pet>(`${BASE}/${id}`, data),
  remove: (id: string) => client.delete(`${BASE}/${id}`),
  appointments: (id: string) => client.get<Appointment[]>(`${BASE}/${id}/appointments`),
  vaccinations: (id: string) => client.get<Vaccination[]>(`${BASE}/${id}/vaccinations`),
  uploadPhoto: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return client.post<Pet>(`${BASE}/${id}/photo`, form, { headers: { "Content-Type": "multipart/form-data" } });
  },
  removePhoto: (id: string) => client.delete<Pet>(`${BASE}/${id}/photo`),
  // Admin
  ofUser: (userId: string) => client.get<Pet[]>(`${BASE}/admin/users/${userId}`),
};
