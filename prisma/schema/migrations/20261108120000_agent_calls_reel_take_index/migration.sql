-- CreateIndex
CREATE INDEX "agent_calls_reel_id_called_at_idx" ON "agent_calls"("reel_id", "called_at");

-- CreateIndex
CREATE INDEX "agent_calls_take_id_called_at_idx" ON "agent_calls"("take_id", "called_at");
