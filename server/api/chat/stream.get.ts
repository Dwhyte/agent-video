import { handleChatStreamGet } from '../../services/ai/chatStreamService'

export default defineEventHandler((event) => handleChatStreamGet(event))
