import type { ProjectDetails } from "../../project/model/types";
import type { Topic } from "../../topic/model/types";
import type { Trainer } from "../../trainer/model/types";

export interface CatalogFile {
  format: "training-catalog";
  version: 1;
  exportedAt: string;
  projects: ProjectDetails[];
  topics: Topic[];
  trainers: Trainer[];
}
