package com.narushi.catalogue;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Catalogue management for admins. Switching an item off is an update with {@code active: false}. */
@RestController
@RequestMapping("/api/admin/catalogue")
class AdminCatalogueController {

    private final CatalogueService service;

    AdminCatalogueController(CatalogueService service) {
        this.service = service;
    }

    @GetMapping
    List<CatalogueItemView> list(
            @RequestParam(required = false) ItemKind kind,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "true") boolean includeInactive) {
        return service.search(kind, q, includeInactive);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    CatalogueItemView create(@Valid @RequestBody CatalogueItemRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    CatalogueItemView update(@PathVariable UUID id, @Valid @RequestBody CatalogueItemRequest request) {
        return service.update(id, request);
    }
}
