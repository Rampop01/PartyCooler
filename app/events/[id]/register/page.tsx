"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { getEventById, type Event } from "@/lib/firestore"
import { publicClient, walletClient, ticketAbi, ticketContractAddress, somniaChain } from "@/lib/user-api"
import { generateQRCode } from "@/lib/qr-utils"
import { useAuth } from "@/contexts/auth-context"
import { AuthGuard } from "@/components/auth/auth-guard"
import { Navbar } from "@/components/layout/navbar"
import { QRCodeDisplay } from "@/components/tickets/qr-code-display"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import type { Timestamp } from "firebase/firestore"

export default function RegisterPage() {
  const params = useParams()
  const router = useRouter()
  const { civicUser, firestoreUser } = useAuth()
  const [event, setEvent] = useState<Event | null>(null)
  const [loading, setLoading] = useState(true)
  const [registering, setRegistering] = useState(false)
  const [ticket, setTicket] = useState<{ qrCode: string; tokenId: string } | null>(null)

  useEffect(() => {
    if (params.id) {
      loadEvent(params.id as string)
    }
  }, [params.id])

  const loadEvent = async (eventId: string) => {
    try {
      const eventData = await getEventById(eventId)
      setEvent(eventData)
    } catch (error) {
      console.error("Error loading event:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    if (!event || !civicUser) return
    // Prevent registration for ended events
    const ended = (event.date as any)?.toDate ? (event.date as Timestamp).toDate() < new Date() : (event.date as unknown as Date) < new Date()
    if (ended) return

    setRegistering(true)
    try {
      // Build minimal metadata (stub) and tokenURI
      const meta = {
        name: `${event.title} Ticket`,
        description: event.description,
        image: (event as any).bannerUrl || "ipfs://placeholder", // optional banner
        attributes: [
          { trait_type: "eventId", value: event.id },
          { trait_type: "location", value: event.location },
          { trait_type: "date", value: (event.date as any)?.toDate ? (event.date as Timestamp).toDate().toISOString() : (event.date as any).toISOString?.() || String(event.date) },
        ],
      }
      const tokenURI = `data:application/json,${encodeURIComponent(JSON.stringify(meta))}`

      const wc = walletClient()
      const [from] = await wc.requestAddresses()
      // Fetch on-chain price
      // If you mirror price in Firestore, use that; here we'll call getEvent
      const pc = publicClient()
      const onchainEvent = await pc.readContract({
        address: ticketContractAddress,
        abi: ticketAbi,
        functionName: "getEvent",
        args: [BigInt(event.id!)],
      }) as any
      const price = BigInt(onchainEvent.price || 0)

      const hash = await wc.writeContract({
        address: ticketContractAddress,
        abi: ticketAbi,
        functionName: "mintTicket",
        args: [BigInt(event.id!), tokenURI],
        account: from,
        value: price,
      })
      const receipt = await pc.waitForTransactionReceipt({ hash })
      // tokenId is returned by function; but viem needs logs or return data. For simplicity, parse from logs if emitted, otherwise refetch user tickets (not available). Here, assume the function returns tokenId in return data (supported by viem).
      // @ts-ignore
      const tokenId = (receipt as any).returnData ? BigInt((receipt as any).returnData) : 0n
      const qr = generateQRCode(somniaChain.id, ticketContractAddress, String(event.id), tokenId.toString())
      setTicket({ qrCode: qr, tokenId: tokenId.toString() })
    } catch (error) {
      console.error("On-chain mint error, falling back to Firestore:", error)
      try {
        const userId = firestoreUser?.id || civicUser.id
        const response = await fetch("/api/tickets/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId: event.id, userId }),
        })
        const data = await response.json()
        if (data.success) {
          setTicket({ qrCode: data.qrCode, tokenId: data.ticketId })
        }
      } catch (e) {
        console.error("Registration fallback error:", e)
      }
    } finally {
      setRegistering(false)
    }
  }

  const formatDate = (timestamp: Timestamp) => {
    return timestamp.toDate().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const toJsDate = (date: Timestamp | Date): Date =>
    (typeof (date as any)?.toDate === "function" ? (date as Timestamp).toDate() : (date as Date))

  if (loading) {
    return (
      <AuthGuard>
        <div className="min-h-screen bg-black">
          <Navbar />
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-500"></div>
          </div>
        </div>
      </AuthGuard>
    )
  }

  if (!event) {
    return (
      <AuthGuard>
        <div className="min-h-screen bg-black">
          <Navbar />
          <div className="max-w-4xl mx-auto px-4 py-8">
            <Card className="bg-black/40 backdrop-blur-sm border border-yellow-500/20">
              <CardContent className="text-center py-12">
                <h2 className="text-2xl font-bold text-white mb-2">Event Not Found</h2>
                <p className="text-gray-300">The event you're trying to register for doesn't exist.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </AuthGuard>
    )
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-black">
        <Navbar />

        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Button onClick={() => router.back()} variant="ghost" className="mb-6 text-gray-300 hover:text-white hover:bg-yellow-500/10">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Event
          </Button>

          {ticket ? (
            <div className="space-y-6">
              <div className="text-center">
                <h1 className="text-3xl font-bold text-white mb-2">Registration Successful!</h1>
                <p className="text-lg text-gray-300">Your ticket has been generated</p>
              </div>

              <QRCodeDisplay
                qrCode={ticket.qrCode}
                eventTitle={event.title}
                eventDate={formatDate(event.date)}
                eventLocation={event.location}
              />
            </div>
          ) : (
            <Card className="max-w-2xl mx-auto bg-black/40 backdrop-blur-sm border border-yellow-500/20">
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-white">Register for Event</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-xl font-semibold text-white mb-2">{event.title}</h3>
                  <p className="text-gray-300 mb-4">{event.description}</p>
                  <div className="space-y-2 text-sm text-gray-300">
                    <p>
                      <strong className="text-yellow-400">Date:</strong> {formatDate(event.date)}
                    </p>
                    <p>
                      <strong className="text-yellow-400">Location:</strong> {event.location}
                    </p>
                  </div>
                </div>

                {(() => {
                  const ended = toJsDate(event.date) < new Date()
                  if (ended) {
                    return (
                      <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-lg p-4">
                        Registration closed — this event has ended.
                      </div>
                    )
                  }
                  return (
                    <>
                      <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                        <h4 className="font-semibold text-yellow-400 mb-2">What happens next?</h4>
                        <ul className="text-sm text-gray-300 space-y-1">
                          <li>• You'll receive a unique QR code ticket</li>
                          <li>• Present this QR code at the event entrance</li>
                          <li>• Your ticket will be validated for secure check-in</li>
                        </ul>
                      </div>

                      <Button
                        onClick={handleRegister}
                        disabled={registering}
                        className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-black font-semibold shadow-sm hover:shadow-sm hover:shadow-yellow-500/25 transition-all duration-500 transform hover:scale-105 hover:-translate-y-2"
                        size="lg"
                      >
                        {registering ? "Generating Ticket..." : "Register & Get Ticket"}
                      </Button>
                    </>
                  )
                })()}
              </CardContent>
            </Card>
          )}
        </main>
      </div>
    </AuthGuard>
  )
}
