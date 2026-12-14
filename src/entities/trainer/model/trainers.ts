import { ref } from "vue";
import {
  createTrainer as createTrainerRequest,
  deleteTrainer as deleteTrainerRequest,
  fetchTrainers,
  updateTrainer as updateTrainerRequest,
} from "../api/trainer-api";
import type { Trainer } from "./types";

const trainerList = ref<Trainer[]>([]);

export function useTrainers() {
  async function loadTrainers() {
    trainerList.value = await fetchTrainers();
  }

  async function addTrainer(name: string) {
    const createdTrainer = await createTrainerRequest(name);
    trainerList.value.push(createdTrainer);
    return createdTrainer;
  }

  async function editTrainer(id: string, name: string) {
    const updatedTrainer = await updateTrainerRequest(id, name);
    await loadTrainers();
    return updatedTrainer;
  }

  async function removeTrainer(id: string) {
    await deleteTrainerRequest(id);
    trainerList.value = trainerList.value.filter(
      (trainer) => trainer.id !== id,
    );
  }

  return {
    trainers: trainerList,
    loadTrainers,
    addTrainer,
    editTrainer,
    removeTrainer,
  };
}
