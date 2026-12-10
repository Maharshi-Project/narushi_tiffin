package com.narushi.billing;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Serialises billing changes for one customer (delivery, cancellation, finalising, adjustments, payments) with a
 * transaction-scoped PostgreSQL advisory lock, so balances read for a decision cannot change underneath it.
 */
@Component
class CustomerBillingLock {

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(propagation = Propagation.MANDATORY)
    void lock(UUID customerId) {
        entityManager
                .createNativeQuery("select 1 from (select pg_advisory_xact_lock(hashtextextended(?1, 0))) l")
                .setParameter(1, "billing:" + customerId)
                .getSingleResult();
    }
}
