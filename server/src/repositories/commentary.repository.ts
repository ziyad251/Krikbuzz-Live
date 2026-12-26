import { CommentaryStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

export const commentaryRepository = {
  updateCommentary(
    deliveryId: string,
    commentary: string,
    status: CommentaryStatus,
    generatedAt: Date
  ) {
    return prisma.delivery.update({
      where: { id: deliveryId },
      data: {
        commentary,
        commentaryStatus: status,
        commentaryGeneratedAt: generatedAt
      }
    });
  }
};
