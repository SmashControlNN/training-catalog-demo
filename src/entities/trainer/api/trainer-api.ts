import { apiRequest } from "../../../shared/api/request";
import { initializeCatalog, readCatalog, removeCatalogTrainer, updateCatalogTrainer } from "../../catalog/model/catalog-store";
import type { Trainer } from "../model/types";

export async function fetchTrainers(): Promise<Trainer[]> {
  await initializeCatalog();
  return readCatalog().trainers;
}

export async function createTrainer(name: string): Promise<Trainer> {
  const trainer = await apiRequest<Trainer>("/api/trainers", { method: "POST", body: JSON.stringify({ name }) });
  updateCatalogTrainer(trainer);
  return trainer;
}

export async function updateTrainer(id: string, name: string): Promise<Trainer> {
  const trainer = await apiRequest<Trainer>(`/api/trainers/${id}`, { method: "PUT", body: JSON.stringify({ name }) });
  updateCatalogTrainer(trainer);
  return trainer;
}

export async function deleteTrainer(id: string): Promise<void> {
  await apiRequest<void>(`/api/trainers/${id}`, { method: "DELETE" });
  removeCatalogTrainer(id);
}
