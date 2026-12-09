package com.narushi.billing;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

interface PaymentRepository extends JpaRepository<Payment, UUID> {

    List<Payment> findByCustomerIdOrderByPaidOnDescCreatedAtDesc(UUID customerId);

    List<Payment> findByOrderByCreatedAtDesc(Limit limit);
}
