package com.narushi.menu;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface MenuRepository extends JpaRepository<Menu, UUID> {

    @EntityGraph(attributePaths = "items")
    Optional<Menu> findByMenuDate(LocalDate menuDate);

    @EntityGraph(attributePaths = "items")
    List<Menu> findByMenuDateBetweenOrderByMenuDateAsc(LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = "items")
    List<Menu> findByStatusAndMenuDateBetweenOrderByMenuDateAsc(MenuStatus status, LocalDate from, LocalDate to);
}
