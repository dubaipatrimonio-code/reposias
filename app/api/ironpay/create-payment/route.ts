import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { amount, description, customer, items } = body

    console.log("[v0] Payment request received:", { amount, description, customer, itemCount: items?.length })

    const apiKey = process.env.IRONPAY_API_KEY

    if (!apiKey) {
      console.error("[v0] IRONPAY_API_KEY not configured")
      return NextResponse.json({ success: false, error: "API key not configured" }, { status: 500 })
    }

    const webhookUrl = process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL}/api/webhook/ironpay`
      : `${request.nextUrl.origin}/api/webhook/ironpay`

    console.log("[v0] Using webhook URL:", webhookUrl)

    const amountInCentavos = Math.round(amount * 100)

    console.log("[v0] Converting amount:", { originalAmount: amount, amountInCentavos })

    const offerHash = `offer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    const ironPayPayload = {
      amount: amountInCentavos,
      offer_hash: offerHash,
      payment_method: "pix",
      installments: 1,
      customer: {
        name: customer?.name || "Cliente",
        email: customer?.email || "cliente@email.com",
        phone_number: customer?.phone || "11999999999",
        document: customer?.cpf?.replace(/\D/g, "") || "",
        street_name: "Rua Principal",
        number: "123",
        complement: "",
        neighborhood: "Centro",
        city: "São Paulo",
        state: "SP",
        zip_code: "01000000",
      },
      cart: items?.map((item: any, index: number) => ({
        product_hash: item.product_hash || `product_${index + 1}`,
        title: item.name || "Produto",
        cover: null,
        price: Math.round((item.unitPrice || item.price || 0) * 100),
        quantity: item.quantity || 1,
        operation_type: 1,
        tangible: false,
      })) || [
        {
          product_hash: "product_1",
          title: description || "Produto",
          cover: null,
          price: amountInCentavos,
          quantity: 1,
          operation_type: 1,
          tangible: false,
        },
      ],
      expire_in_days: 1,
      transaction_origin: "api",
      tracking: {
        src: "",
        utm_source: "",
        utm_medium: "",
        utm_campaign: "",
        utm_term: "",
        utm_content: "",
      },
      postback_url: webhookUrl,
    }

    console.log("[v0] Sending to IronPay:", {
      ...ironPayPayload,
      customer: { ...ironPayPayload.customer, document: "[HIDDEN]" },
    })

    const ironPayResponse = await fetch(
      `https://api.ironpayapp.com.br/api/public/v1/transactions?api_token=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(ironPayPayload),
      },
    )

    const responseText = await ironPayResponse.text()
    console.log("[v0] IronPay raw response:", responseText)

    let result
    try {
      result = JSON.parse(responseText)
    } catch (parseError) {
      console.error("[v0] Failed to parse IronPay response:", parseError)
      return NextResponse.json(
        {
          success: false,
          error: "Resposta inválida da API de pagamento",
        },
        { status: 500 },
      )
    }

    console.log("[v0] IronPay parsed response:", result)

    if (result.event === "transaction" && result.payment_status === "waiting_payment" && result.pix) {
      const pixData = result.pix
      const qrCode = pixData.pix_qr_code || pixData.qr_code

      console.log("[v0] PIX payment created successfully:", {
        transactionId: result.id,
        hash: result.hash,
        hasQrCode: !!qrCode,
        paymentStatus: result.payment_status,
      })

      return NextResponse.json({
        success: true,
        qr_code: qrCode,
        pix_code: qrCode, // Código PIX para copiar
        transaction_hash: result.hash,
        transaction_id: result.id,
        amount: result.amount,
        status: result.payment_status,
        payment_method: result.payment_method,
      })
    } else if (result.success !== false && (result.data || result.qr_code || result.pix_qr_code)) {
      // Fallback para outros formatos de resposta
      const data = result.data || result
      return NextResponse.json({
        success: true,
        qr_code: data.pix_qr_code || data.qr_code,
        transaction_hash: data.hash || data.transaction_hash,
        payment_url: data.payment_url,
        pix_code: data.pix_code || data.pix_qr_code,
        amount: data.amount,
        status: data.status,
      })
    } else {
      console.error("[v0] IronPay error:", result)
      return NextResponse.json(
        {
          success: false,
          error: result.message || result.error || "Erro ao criar pagamento",
        },
        { status: 400 },
      )
    }
  } catch (error) {
    console.error("[v0] Iron Pay API Error:", error)
    return NextResponse.json(
      {
        success: false,
        error: "Erro interno do servidor",
      },
      { status: 500 },
    )
  }
}
