package com.narushi.customer;

import com.narushi.auth.Role;
import com.narushi.auth.User;
import com.narushi.auth.UserRepository;
import com.narushi.common.ApiException;
import com.narushi.common.MobileNumber;
import com.narushi.customer.CustomerViews.AddressView;
import com.narushi.customer.CustomerViews.AdminCustomerView;
import com.narushi.customer.CustomerViews.CustomerPart;
import com.narushi.customer.CustomerViews.MeView;
import com.narushi.delivery.DeliveryAreaService;
import com.narushi.notification.NotificationService;
import com.narushi.notification.NotificationType;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Signup, approval decisions and delivery addresses (BUSINESS_RULES §2, §6). */
@Service
public class CustomerService {

    private final UserRepository users;
    private final CustomerRepository customers;
    private final CustomerAddressRepository addresses;
    private final DeliveryAreaService deliveryAreas;
    private final PasswordEncoder passwordEncoder;
    private final NotificationService notifications;
    private final Clock clock;

    CustomerService(
            UserRepository users,
            CustomerRepository customers,
            CustomerAddressRepository addresses,
            DeliveryAreaService deliveryAreas,
            PasswordEncoder passwordEncoder,
            NotificationService notifications,
            Clock clock) {
        this.users = users;
        this.customers = customers;
        this.addresses = addresses;
        this.deliveryAreas = deliveryAreas;
        this.passwordEncoder = passwordEncoder;
        this.notifications = notifications;
        this.clock = clock;
    }

    /** Creates a pending customer with their first address as the default, and tells the admins. */
    @Transactional
    User register(SignupRequest request) {
        String mobile = MobileNumber.fromField("mobile", request.mobile());
        if (users.existsByMobile(mobile)) {
            throw ApiException.conflict("MOBILE_TAKEN", "This mobile number already has an account. Please log in.");
        }
        User user = users.save(
                new User(mobile, request.fullName(), passwordEncoder.encode(request.password()), Role.CUSTOMER, false));
        Customer customer = customers.saveAndFlush(new Customer(user.getId())); // flush reads back the customer code
        addresses.save(new CustomerAddress(user.getId(), request.address(), true));
        notifications.notifyAdmins(
                NotificationType.CUSTOMER_SIGNED_UP,
                "New signup",
                user.getFullName() + " (" + customer.getCustomerCode() + ") is waiting for approval.",
                "/admin/customers");
        return user;
    }

    @Transactional(readOnly = true)
    MeView me(UUID userId) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        CustomerPart customer = customers
                .findById(userId)
                .map(c -> new CustomerPart(c.getCustomerCode(), c.getApprovalStatus(), c.getApprovalNote()))
                .orElse(null);
        return new MeView(
                user.getId(),
                user.getMobile(),
                user.getFullName(),
                user.getRole().name(),
                user.isMustChangePassword(),
                customer);
    }

    /** Customer numbers for the admin dashboard. */
    public record CustomerCounts(long pending, long pendingNewPincode, long approved, long blocked) {}

    @Transactional(readOnly = true)
    public CustomerCounts counts() {
        long pendingNewPincode = listForAdmin(ApprovalStatus.PENDING).stream()
                .filter(c -> c.defaultAddress() != null && !c.defaultAddress().pincodeServed())
                .count();
        return new CustomerCounts(
                customers.countByApprovalStatus(ApprovalStatus.PENDING),
                pendingNewPincode,
                customers.countByApprovalStatus(ApprovalStatus.APPROVED),
                customers.countByApprovalStatus(ApprovalStatus.BLOCKED));
    }

    // --- Admin: approval ---------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    List<AdminCustomerView> listForAdmin(ApprovalStatus status) {
        List<Customer> list = customers.findByApprovalStatusOrderByCreatedAtAsc(status);
        List<UUID> ids = list.stream().map(Customer::getId).toList();
        Map<UUID, User> usersById =
                users.findAllById(ids).stream().collect(Collectors.toMap(User::getId, Function.identity()));
        Map<UUID, CustomerAddress> defaultAddresses =
                addresses.findByCustomerIdInAndDefaultAddressTrueAndArchivedAtIsNull(ids).stream()
                        .collect(Collectors.toMap(CustomerAddress::getCustomerId, Function.identity()));
        Map<String, java.math.BigDecimal> served = charges(defaultAddresses.values());
        return list.stream()
                .map(c -> {
                    User u = usersById.get(c.getId());
                    CustomerAddress a = defaultAddresses.get(c.getId());
                    return new AdminCustomerView(
                            c.getId(),
                            c.getCustomerCode(),
                            u.getFullName(),
                            u.getMobile(),
                            c.getApprovalStatus(),
                            c.getApprovalNote(),
                            c.getCreatedAt(),
                            c.getDecidedAt(),
                            a == null ? null : AddressView.of(a, served.get(a.getPincode())));
                })
                .toList();
    }

    @Transactional
    void approve(UUID customerId, UUID adminId) {
        customer(customerId).approve(adminId, clock.instant());
    }

    @Transactional
    void reject(UUID customerId, UUID adminId, String note) {
        customer(customerId).reject(adminId, note, clock.instant());
    }

    @Transactional
    void block(UUID customerId, UUID adminId, String note) {
        customer(customerId).block(adminId, note, clock.instant());
    }

    /** Approves those of the listed customers who are PENDING, each as a single approval; the rest are skipped. */
    @Transactional
    int approveMany(Collection<UUID> customerIds, UUID adminId) {
        Instant now = clock.instant();
        List<Customer> pending = customers.findAllById(Set.copyOf(customerIds)).stream()
                .filter(c -> c.getApprovalStatus() == ApprovalStatus.PENDING)
                .toList();
        pending.forEach(c -> c.approve(adminId, now));
        return pending.size();
    }

    /** Blocks those of the listed customers who are APPROVED, each as a single block; the rest are skipped. */
    @Transactional
    int blockMany(Collection<UUID> customerIds, UUID adminId, String note) {
        Instant now = clock.instant();
        List<Customer> approved = customers.findAllById(Set.copyOf(customerIds)).stream()
                .filter(c -> c.getApprovalStatus() == ApprovalStatus.APPROVED)
                .toList();
        approved.forEach(c -> c.block(adminId, note, now));
        return approved.size();
    }

    private Customer customer(UUID customerId) {
        return customers.findById(customerId).orElseThrow(() -> ApiException.notFound("Customer"));
    }

    // --- Customer: addresses -----------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    List<AddressView> addresses(UUID customerId) {
        List<CustomerAddress> list = addresses.findByCustomerIdAndArchivedAtIsNullOrderByCreatedAtAsc(customerId);
        Map<String, java.math.BigDecimal> served = charges(list);
        return list.stream()
                .map(a -> AddressView.of(a, served.get(a.getPincode())))
                .toList();
    }

    @Transactional
    AddressView addAddress(UUID customerId, AddressFields fields) {
        boolean first = addresses
                .findByCustomerIdAndArchivedAtIsNullOrderByCreatedAtAsc(customerId)
                .isEmpty();
        CustomerAddress address = addresses.save(new CustomerAddress(customerId, fields, first));
        return view(address);
    }

    @Transactional
    AddressView updateAddress(UUID customerId, UUID addressId, AddressFields fields) {
        CustomerAddress address = ownAddress(customerId, addressId);
        address.update(fields);
        return view(address);
    }

    @Transactional
    void makeDefault(UUID customerId, UUID addressId) {
        CustomerAddress target = ownAddress(customerId, addressId);
        for (CustomerAddress a : addresses.findByCustomerIdAndArchivedAtIsNullOrderByCreatedAtAsc(customerId)) {
            if (a.isDefaultAddress() && !a.getId().equals(addressId)) {
                a.setDefault(false);
                addresses.saveAndFlush(a); // clear the old default before setting the new one (unique index)
            }
        }
        target.setDefault(true);
    }

    @Transactional
    void archiveAddress(UUID customerId, UUID addressId) {
        CustomerAddress address = ownAddress(customerId, addressId);
        if (address.isDefaultAddress()) {
            throw ApiException.conflict("DEFAULT_ADDRESS", "Choose another default address before removing this one");
        }
        address.archive(clock.instant());
    }

    private CustomerAddress ownAddress(UUID customerId, UUID addressId) {
        return addresses
                .findByIdAndCustomerIdAndArchivedAtIsNull(addressId, customerId)
                .orElseThrow(() -> ApiException.notFound("Address"));
    }

    private AddressView view(CustomerAddress address) {
        return AddressView.of(address, charges(List.of(address)).get(address.getPincode()));
    }

    private Map<String, java.math.BigDecimal> charges(java.util.Collection<CustomerAddress> list) {
        return deliveryAreas.chargesFor(
                list.stream().map(CustomerAddress::getPincode).collect(Collectors.toSet()));
    }

    // --- For the order module --------------------------------------------------------------------------------------

    /** A delivery address copied onto an order (BUSINESS_RULES §5: orders keep their own copy). */
    public record AddressSnapshot(
            UUID id,
            String label,
            String houseNumber,
            String buildingOrSociety,
            String locality,
            String cityArea,
            String pincode) {}

    /** Name, mobile and code of a customer, for admin order screens. */
    public record Contact(UUID id, String customerCode, String fullName, String mobile) {}

    /** Throws unless the customer may order (BUSINESS_RULES §2: only APPROVED customers). */
    @Transactional(readOnly = true)
    public void requireApproved(UUID customerId) {
        ApprovalStatus status = customers
                .findById(customerId)
                .map(Customer::getApprovalStatus)
                .orElseThrow(() -> ApiException.notFound("Customer"));
        if (status != ApprovalStatus.APPROVED) {
            throw new ApiException(
                    org.springframework.http.HttpStatus.FORBIDDEN,
                    "ACCOUNT_NOT_APPROVED",
                    status == ApprovalStatus.PENDING
                            ? "Your account is waiting for approval"
                            : "Your account cannot order right now. Please contact us on WhatsApp.");
        }
    }

    /** One of the customer's own current addresses. */
    @Transactional(readOnly = true)
    public AddressSnapshot addressForOrder(UUID customerId, UUID addressId) {
        CustomerAddress a = addresses
                .findByIdAndCustomerIdAndArchivedAtIsNull(addressId, customerId)
                .orElseThrow(() -> ApiException.invalidField("addressId", "Choose one of your delivery addresses"));
        return new AddressSnapshot(
                a.getId(),
                a.getLabel(),
                a.getHouseNumber(),
                a.getBuildingOrSociety(),
                a.getLocality(),
                a.getCityArea(),
                a.getPincode());
    }

    @Transactional(readOnly = true)
    public Map<UUID, Contact> contacts(java.util.Collection<UUID> customerIds) {
        Map<UUID, String> codes = customers.findAllById(customerIds).stream()
                .collect(Collectors.toMap(Customer::getId, Customer::getCustomerCode));
        return users.findAllById(customerIds).stream()
                .collect(Collectors.toMap(
                        User::getId,
                        u -> new Contact(u.getId(), codes.get(u.getId()), u.getFullName(), u.getMobile())));
    }
}
