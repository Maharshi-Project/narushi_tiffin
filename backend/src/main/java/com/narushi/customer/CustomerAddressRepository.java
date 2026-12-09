package com.narushi.customer;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface CustomerAddressRepository extends JpaRepository<CustomerAddress, UUID> {

    List<CustomerAddress> findByCustomerIdAndArchivedAtIsNullOrderByCreatedAtAsc(UUID customerId);

    Optional<CustomerAddress> findByIdAndCustomerIdAndArchivedAtIsNull(UUID id, UUID customerId);

    List<CustomerAddress> findByCustomerIdInAndDefaultAddressTrueAndArchivedAtIsNull(Collection<UUID> customerIds);
}
