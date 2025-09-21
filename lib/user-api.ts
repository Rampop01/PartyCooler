import { createPublicClient, createWalletClient, custom, http, type Address } from "viem"
import type { Abi } from "viem"

export const ticketContractAddress = (process.env.NEXT_PUBLIC_TICKET_CONTRACT_ADDRESS || "") as `0x${string}`

export const ticketAbi: Abi = [
  {
    "type": "function",
    "name": "createEvent",
    "stateMutability": "nonpayable",
    "inputs": [
      { "name": "name", "type": "string" },
      { "name": "description", "type": "string" },
      { "name": "location", "type": "string" },
      { "name": "date", "type": "uint256" },
      { "name": "price", "type": "uint256" },
      { "name": "maxTickets", "type": "uint256" },
      { "name": "refundable", "type": "bool" }
    ],
    "outputs": [{ "name": "eventId", "type": "uint256" }]
  },
  {
    "type": "function",
    "name": "mintTicket",
    "stateMutability": "payable",
    "inputs": [
      { "name": "eventId", "type": "uint256" },
      { "name": "tokenURI", "type": "string" }
    ],
    "outputs": [{ "name": "ticketId", "type": "uint256" }]
  },
  {
    "type": "function",
    "name": "validateTicket",
    "stateMutability": "view",
    "inputs": [
      { "name": "ticketId", "type": "uint256" },
      { "name": "eventId", "type": "uint256" }
    ],
    "outputs": [
      { "name": "valid", "type": "bool" },
      { "name": "checkedIn", "type": "bool" },
      { "name": "ownerAddr", "type": "address" }
    ]
  },
  {
    "type": "function",
    "name": "checkIn",
    "stateMutability": "nonpayable",
    "inputs": [{ "name": "ticketId", "type": "uint256" }],
    "outputs": []
  },
  {
    "type": "function",
    "name": "getEvent",
    "stateMutability": "view",
    "inputs": [{ "name": "eventId", "type": "uint256" }],
    "outputs": [
      {
        "components": [
          { "name": "id", "type": "uint256" },
          { "name": "name", "type": "string" },
          { "name": "description", "type": "string" },
          { "name": "location", "type": "string" },
          { "name": "date", "type": "uint256" },
          { "name": "organizer", "type": "address" },
          { "name": "price", "type": "uint256" },
          { "name": "maxTickets", "type": "uint256" },
          { "name": "minted", "type": "uint256" },
          { "name": "refundable", "type": "bool" },
          { "name": "canceled", "type": "bool" }
        ],
        "name": "",
        "type": "tuple"
      }
    ]
  }
]

export interface ChainConfig {
  id: number
  name: string
  rpcUrl: string
  nativeCurrencySymbol: string
}

export const somniaChain: ChainConfig = {
  id: Number(process.env.NEXT_PUBLIC_SOMNIA_CHAIN_ID || 0),
  name: process.env.NEXT_PUBLIC_SOMNIA_CHAIN_NAME || "Somnia",
  rpcUrl: process.env.NEXT_PUBLIC_SOMNIA_RPC_URL || "",
  nativeCurrencySymbol: process.env.NEXT_PUBLIC_SOMNIA_NATIVE_SYMBOL || "SOM",
}

export const publicClient = () =>
  createPublicClient({
    transport: http(somniaChain.rpcUrl),
    chain: {
      id: somniaChain.id,
      name: somniaChain.name,
      nativeCurrency: { name: somniaChain.nativeCurrencySymbol, symbol: somniaChain.nativeCurrencySymbol, decimals: 18 },
      rpcUrls: { default: { http: [somniaChain.rpcUrl] } },
    },
  })

export const walletClient = () => {
  if (typeof window === "undefined") throw new Error("wallet client only in browser")
  return createWalletClient({
    transport: custom((window as any).ethereum),
    chain: {
      id: somniaChain.id,
      name: somniaChain.name,
      nativeCurrency: { name: somniaChain.nativeCurrencySymbol, symbol: somniaChain.nativeCurrencySymbol, decimals: 18 },
      rpcUrls: { default: { http: [somniaChain.rpcUrl] } },
    },
  })
}

export const getSignerAddress = async (): Promise<Address> => {
  const wc = walletClient()
  const [address] = await wc.requestAddresses()
  return address as Address
}

import { collection, getDoc, getDocs, doc } from "firebase/firestore";
import { db } from "./firebase";
import { User } from "./firestore";

export const getUserById = async (id: string): Promise<User | null> => {
  const docRef = doc(db, "users", id);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) return null;
  return { id: docSnap.id, ...docSnap.data() } as User;
};
