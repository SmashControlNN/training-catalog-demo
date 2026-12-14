import { ref } from "vue";
import {
  createProject as createProjectRequest,
  deleteProject as deleteProjectRequest,
  fetchProjects,
  updateProject as updateProjectRequest,
} from "../api/project-api";
import type { Project, ProjectDetails, ProjectWritePayload } from "./types";

const projectList = ref<Project[]>([]);

export function useProjects() {
  async function loadProjects() {
    projectList.value = await fetchProjects();
  }

  async function addProject(project: ProjectWritePayload) {
    const createdProject = await createProjectRequest(project);
    await loadProjects();
    return createdProject;
  }

  async function editProject(id: string, project: ProjectWritePayload) {
    const updatedProject = await updateProjectRequest(id, project);
    await loadProjects();
    return updatedProject;
  }

  async function removeProject(id: string) {
    await deleteProjectRequest(id);
    projectList.value = projectList.value.filter(
      (project) => project.id !== id,
    );
  }

  return {
    projects: projectList,
    loadProjects,
    addProject,
    editProject,
    removeProject,
  };
}
