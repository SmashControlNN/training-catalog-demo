import type { ProjectMaterial } from "../../project/model/types";

export type Material = ProjectMaterial;

export interface MaterialWritePayload {
  projectId: string;
  title: string;
  type: string;
  description: string;
  url: string;
  notes: string;
  status: Material["status"];
  topicIds: string[];
  trainerIds: string[];
}
