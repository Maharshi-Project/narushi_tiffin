package com.narushi.auth;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByMobile(String mobile);

    boolean existsByMobile(String mobile);

    boolean existsByRole(Role role);

    /** Ids of users with the role who can still log in. */
    @Query("select u.id from User u where u.role = :role and u.enabled = true")
    List<UUID> findEnabledIdsByRole(Role role);
}
