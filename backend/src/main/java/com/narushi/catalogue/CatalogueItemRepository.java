package com.narushi.catalogue;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CatalogueItemRepository extends JpaRepository<CatalogueItem, UUID> {

    @Query("""
            select i from CatalogueItem i
            where (:kind is null or i.kind = :kind)
              and (:includeInactive = true or i.active = true)
              and (:search is null or lower(i.name) like :search)
            order by i.kind, lower(i.name)
            """)
    List<CatalogueItem> search(ItemKind kind, boolean includeInactive, String search);

    @Query("select i.kind, count(i) from CatalogueItem i where i.active = true group by i.kind")
    List<Object[]> countActiveByKind();

    @Query(
            "select count(i) > 0 from CatalogueItem i where i.kind = :kind and lower(i.name) = lower(:name) and i.id <> :exceptId")
    boolean nameTaken(ItemKind kind, String name, UUID exceptId);
}
