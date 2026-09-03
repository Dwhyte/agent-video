import { handleChatStreamPost } from '../../services/ai/chatStreamService'

export default defineEventHandler((event) => handleChatStreamPost(event))
