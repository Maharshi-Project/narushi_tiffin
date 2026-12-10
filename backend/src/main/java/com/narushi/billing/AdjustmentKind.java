package com.narushi.billing;

/** Why a bill's total changed after its orders (BUSINESS_RULES §10). */
public enum AdjustmentKind {
    /** Credit for an order cancelled after its bill was finalised. */
    ORDER_CANCELLED,
    /** One side of a pair moving a negative balance into the customer's next bill. */
    CARRIED_FORWARD,
    /** A credit or charge the admin added, with a reason. */
    MANUAL
}
