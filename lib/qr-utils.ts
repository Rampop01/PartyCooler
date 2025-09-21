import { v4 as uuidv4 } from "uuid"

// New format: PCT-{chainId}-{contract}-{eventId}-{tokenId}
export const generateQRCode = (chainId: number, contract: string, eventId: string | number, tokenId: string | number): string => {
  return `PCT-${chainId}-${contract}-${eventId}-${tokenId}`
}

export const parseQRCode = (qrCode: string): null | { chainId: number; contract: string; eventId: string; tokenId: string } => {
  const parts = qrCode.split("-")
  if (parts.length !== 5 || parts[0] !== "PCT") {
    return null
  }
  const chainId = Number(parts[1])
  if (!Number.isFinite(chainId)) return null
  return {
    chainId,
    contract: parts[2],
    eventId: parts[3],
    tokenId: parts[4],
  }
}
