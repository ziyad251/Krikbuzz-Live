import { predictionRepository } from "../repositories/prediction.repository";

export const predictionScoringService = {
  scoreCompletedOvers(matchId: string) {
    return predictionRepository.scoreCompletedOvers(matchId);
  }
};
