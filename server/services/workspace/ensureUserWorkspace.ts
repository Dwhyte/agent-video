import { ensureHouseSignatureBook } from '../signature/signatureBookService'

export async function ensureUserWorkspace(userId: string) {
  await ensureHouseSignatureBook(userId)
}
