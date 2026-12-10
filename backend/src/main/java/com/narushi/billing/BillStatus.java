package com.narushi.billing;

/** BUSINESS_RULES §10: open (running) during the week, finalised (frozen) once the admin closes it. */
public enum BillStatus {
    OPEN,
    FINALISED
}
