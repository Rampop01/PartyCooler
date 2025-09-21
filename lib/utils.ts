import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getEnv(name: string, fallback: string = ""): string {
  if (typeof process !== "undefined" && process.env && process.env[name]) return process.env[name] as string
  if (typeof window !== "undefined" && (window as any).__env && (window as any).__env[name]) return (window as any).__env[name]
  return fallback
}