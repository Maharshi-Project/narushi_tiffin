package com.narushi.delivery;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DeliveryAreaRepository extends JpaRepository<DeliveryArea, UUID> {

    /** Which of these pincodes the kitchen currently delivers to. */
    @Query("select a.pincode from DeliveryArea a where a.active = true and a.pincode in :pincodes")
    Set<String> findServedPincodes(Collection<String> pincodes);

    List<DeliveryArea> findAllByOrderByPincodeAsc();

    boolean existsByPincode(String pincode);

    long countByActiveTrue();

    java.util.Optional<DeliveryArea> findByPincodeAndActiveTrue(String pincode);

    List<DeliveryArea> findByActiveTrueAndPincodeIn(Collection<String> pincodes);
}
