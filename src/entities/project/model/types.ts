export type ProjectType = string;

export type ProjectStatus = "draft" | "published" | "archived";

export interface Project {
  id: string;
  title: string;
  type: ProjectType;
  group: string;
  description: string;
  audience: string;
  duration: string;
  materials: number;
  materialTitles?: string[];
  authors: string[];
  tags: string[];
  methodologistDescription?: string;
  goals?: string;
  projectManager?: string | null;
  leadMethodologist?: string | null;
  status?: ProjectStatus;
  searchText?: string;
}

export interface ProjectTopic {
  id: string;
  title: string;
  group: string;
  keywords: string[];
}

export interface ProjectTrainer {
  id: string;
  name: string;
  role: "author" | "trainer" | "manager" | "methodologist";
}

export interface ProjectMaterial {
  id: string;
  title: string;
  type: string;
  description: string;
  url: string;
  notes: string;
  status: "active" | "archived";
  authors: string[];
  topics: string[];
  topicIds?: string[];
  trainerIds?: string[];
  updatedAt?: string;
}

export interface ProjectDetails {
  id: string;
  title: string;
  type: ProjectType;
  group: string;
  participantDescription: string;
  methodologistDescription: string;
  goals: string;
  audience: string;
  duration: string;
  projectManager: string | null;
  leadMethodologist: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  topics: ProjectTopic[];
  trainers: ProjectTrainer[];
  materials: ProjectMaterial[];
  detailsLoaded?: boolean;
  summaryTags?: string[];
  summarySearchText?: string;
}

export interface ProjectWritePayload {
  title: string;
  type: ProjectType;
  group: string;
  participantDescription: string;
  methodologistDescription: string;
  goals: string;
  audience: string;
  duration: string;
  projectManager: string;
  leadMethodologist: string;
  status: ProjectStatus;
  topicIds: string[];
  authorIds: string[];
  trainerIds: string[];
  expectedUpdatedAt?: string;
}
