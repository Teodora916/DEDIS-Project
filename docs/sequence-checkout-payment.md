# Sequence diagram – checkout and payment

A logged-in customer pays for the cart. The order becomes `Paid` only when Stripe's signed webhook
arrives (NFR-04); the browser coming back to the success page is not treated as proof of payment.
Stripe runs in test mode only (NFR-03).

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant UI as CheckoutPage / SuccessPage (React)
    participant OC as OrdersController
    participant OS as OrderService
    participant DB as PostgreSQL
    participant S as Stripe
    participant WC as WebhooksController
    participant WS as WebhookService
    participant M as SMTP (Mailpit)

    C->>UI: delivery details, "Pay by card"
    UI->>OC: POST /api/orders/checkout (JWT)
    OC->>OS: CheckoutAsync(userId, dto)
    OS->>DB: cart lines with current prices and stock
    alt empty cart / not enough stock
        OS-->>UI: 422 / 409
    end
    OS->>OS: OrderTotals (VAT included, delivery)
    OS->>DB: INSERT Order (Pending) + OrderItems (price snapshot)
    OS->>S: create Checkout Session (items, delivery, order_id)
    S-->>OS: session id + payment page URL
    OS->>DB: Order.StripeSessionId
    OS-->>UI: { orderId, sessionUrl }
    UI->>S: redirect to the hosted payment page
    C->>S: card 4242 4242 4242 4242
    S-->>UI: redirect to /checkout/success?order={id}
    loop every 2 s, at most 60 s
        UI->>OC: GET /api/orders/{id}
        OC-->>UI: status Pending
    end
    S->>WC: POST /api/webhooks/stripe<br/>checkout.session.completed + Stripe-Signature
    WC->>WS: HandleStripeEventAsync(raw body, signature)
    WS->>WS: verify signature and timestamp (else 400)
    WS->>DB: StripeEventId already recorded?
    alt already processed or order not Pending
        WS-->>WC: skip
    else first delivery
        WS->>WS: amount collected = order total?
        rect rgb(235, 245, 238)
            note over WS,DB: one transaction
            WS->>DB: INSERT StripeTransaction (unique StripeEventId)
            WS->>DB: Order.Status = Paid
            WS->>DB: UPDATE Products stock − quantity
            WS->>DB: DELETE CartItems of the user
        end
        WS->>M: order confirmation email
    end
    WC-->>S: 200 (500 on errors, so Stripe retries)
    UI->>OC: GET /api/orders/{id}
    OC-->>UI: status Paid
    UI-->>C: "Thank you for your order"
```

**Alternative flows**

* The customer cancels on Stripe's page: Stripe returns to `/checkout?cancelled=1`; the cart is unchanged
  and the order stays `Pending` until Stripe sends `checkout.session.expired`, which cancels it.
* Stripe cannot create the session: the order is set to `Cancelled` and the error is returned.
* A failed card does not end the session (the customer can try another card), so it changes nothing.
