import { apiRequest } from "../../../shared/api/request";
import { initializeCatalog, readCatalog, removeCatalogMaterial, updateCatalogMaterial } from "../../catalog/model/catalog-store";
import type { Material, MaterialWritePayload } from "../model/types";

export async function createMaterial(projectId: string, input: Omit<MaterialWritePayload, "projectId">): Promise<Material> {
  const material = await apiRequest<Material>(`/api/projects/${projectId}/materials`, { method: "POST", body: JSON.stringify(input) });
  updateCatalogMaterial(material, projectId);
  return material;
}

export async function updateMaterial(id: string, input: MaterialWritePayload): Promise<Material> {
  await initializeCatalog();
  const current = readCatalog().projects.flatMap((project) => project.materials).find((item) => item.id === id);
  if (!current) throw new Error("Материал не найден.");
  const material = await apiRequest<Material>(`/api/materials/${id}`, { method: "PUT", body: JSON.stringify({ ...input, expectedUpdatedAt: current.updatedAt }) });
  updateCatalogMaterial(material, input.projectId);
  return material;
}

export async function deleteMaterial(id: string): Promise<void> {
  await apiRequest<void>(`/api/materials/${id}`, { method: "DELETE" });
  removeCatalogMaterial(id);
}
