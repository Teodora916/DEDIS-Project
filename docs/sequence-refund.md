# Sequence diagram – refund

An admin refunds a paid order from its detail page, in full or in part (FR-16). The money goes back through
Stripe (test mode, NFR-03); only a refund can make an order `Refunded` (NFR-04).

```mermaid
sequenceDiagram
    autonumber
    actor A as Admin
    participant UI as AdminOrderDetailPage (React)
    participant OC as AdminOrdersController
    participant PS as AdminPaymentService
    participant DB as PostgreSQL
    participant S as Stripe
    participant M as SMTP (Mailpit)

    A->>UI: "Refund": amount, reason, restock?
    UI->>OC: POST /api/admin/orders/{id}/refund (JWT, AdminOnly)
    OC->>PS: RefundAsync(orderId, dto)
    PS->>DB: order with payment and items
    alt no payment, not a paid status, nothing left or amount too high
        PS-->>UI: 409
    else restock without a full first refund
        PS-->>UI: 422
    end
    PS->>S: create Refund (payment intent, amount in minor units, reason)<br/>Idempotency-Key: payment + already refunded + amount
    S-->>PS: refund id (the same one again for a repeated key)
    rect rgb(235, 245, 238)
        note over PS,DB: one transaction
        PS->>DB: UPDATE StripeTransaction SET refunded += amount<br/>WHERE RefundId ≠ id AND refunded + amount ≤ paid
        opt a row was updated (first time for this refund)
            opt nothing left to refund
                PS->>DB: Order.Status = Refunded
            end
            opt restock
                PS->>DB: UPDATE Products stock + quantity
            end
        end
    end
    opt a row was updated
        PS->>M: refund email to the customer
    end
    PS-->>UI: order with new refundable amount
    UI-->>A: "Refunded … for order …"
```

**Why the conditional update.** A double click or a retried request sends the same idempotency key, so Stripe
returns the refund it already made instead of refunding twice. The `WHERE` clause then matches no row, because
that refund id is already recorded, so the amount is not added twice, stock is not returned twice and no second
email is sent.

**Alternative flows**

* Stripe refuses the refund (for example the card was already refunded in the dashboard): 409 with Stripe's
  message; nothing is changed in the database.
* A partial refund keeps the order in its fulfilment status; the payments list shows it as partly refunded and
  the reports deduct the refunded amount from revenue.
