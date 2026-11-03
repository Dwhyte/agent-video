import { z } from "zod";
import { defineMcpTool } from "@nuxtjs/mcp-toolkit/server";
import {
  requireBatchConnection,
  updateReviewBatch,
} from "../../services/review/reviewService";
import { runMcpTool } from "../../services/mcp/runTool";
export default defineMcpTool({
  name: "update_review_batch",
  description:
    "Report real progress for a review batch. Supply check_id and step together. Use record_check_reply for finished notes. Link result_take_id after complete_render_upload. Delivery requires replies for every note and an uploaded render.",
  inputSchema: {
    review_batch_id: z.string().uuid(),
    check_id: z.string().min(1).nullish(),
    step: z.enum(["pending", "checking", "missed"]).nullish(),
    result_take_id: z.string().min(1).nullish(),
  },
  handler: (input) =>
    runMcpTool("update_review_batch", input, async (actor) => {
      await requireBatchConnection(
        actor.userId,
        input.review_batch_id,
        actor.tokenId,
      );
      const result = await updateReviewBatch(actor.userId, {
        batchId: input.review_batch_id,
        checkId: input.check_id,
        step: input.step,
        resultTakeId: input.result_take_id,
      });
      return { result, takeId: input.result_take_id };
    }),
});
