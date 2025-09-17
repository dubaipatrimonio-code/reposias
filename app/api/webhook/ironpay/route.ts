import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Log the webhook data for debugging
    console.log("IronPay Webhook received:", body)

    // Here you would typically:
    // 1. Verify the webhook signature
    // 2. Update order status in your database
    // 3. Send confirmation emails
    // 4. Update inventory

    const { transaction_hash, status, amount, payment_method, paid_at } = body

    if (status === "paid") {
      // Payment confirmed - update order status
      console.log(`Payment confirmed for transaction: ${transaction_hash}`)

      // You can add your business logic here:
      // - Update database
      // - Send confirmation email
      // - Trigger order preparation
    }

    return NextResponse.json({ received: true }, { status: 200 })
  } catch (error) {
    console.error("Webhook error:", error)
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 })
  }
}
