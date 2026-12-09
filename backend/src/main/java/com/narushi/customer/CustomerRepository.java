package com.narushi.customer;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerRepository extends JpaRepository<Customer, UUID> {

    List<Customer> findByApprovalStatusOrderByCreatedAtAsc(ApprovalStatus status);

    long countByApprovalStatus(ApprovalStatus status);
}
