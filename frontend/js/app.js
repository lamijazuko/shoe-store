/*
 * Application bootstrap.
 */
$(document).ready(function () {
    const AUTH_VIEWS = ["login", "register"];
    const API_BASE = window.location.pathname.replace(/\/frontend(\/.*)?$/, "") + "/backend/api/v1";
    const app = $.spapp({ templateDir: "./views/", defaultView: "dashboard", pageNotFound: "error_404" });

    function getToken() { return localStorage.getItem("token"); }
    function getUser() { try { return JSON.parse(localStorage.getItem("user") || "null"); } catch (e) { return null; } }
    function setSession(data) { localStorage.setItem("token", data.token); localStorage.setItem("user", JSON.stringify(data.user)); }
    function clearSession() { localStorage.removeItem("token"); localStorage.removeItem("user"); }
    function isAdmin() { const u = getUser(); return u && u.role === "admin"; }
    function authHeaders() { const t = getToken(); return t ? { Authorization: "Bearer " + t } : {}; }

    function notify(message, type) {
        const cls = type === "error" ? "danger" : (type || "success");
        const box = $("#app-alert");
        box.removeClass("d-none alert-success alert-danger alert-warning").addClass("alert-" + cls).text(message);
        clearTimeout(window.__alertTimer);
        window.__alertTimer = setTimeout(() => box.addClass("d-none"), 3000);
    }

    function api(method, path, data) {
        return $.ajax({
            url: API_BASE + path,
            method: method,
            data: data ? JSON.stringify(data) : undefined,
            contentType: "application/json",
            headers: authHeaders()
        }).catch(function (xhr) {
            const msg = (xhr.responseJSON && xhr.responseJSON.error && xhr.responseJSON.error.message)
                || (xhr.status ? "Request failed (" + xhr.status + ")." : "Cannot reach server. Is the PHP server running?");
            if (xhr.status === 401) {
                clearSession();
                location.hash = "#login";
                notify("Please log in to continue.", "warning");
            } else {
                notify(msg, "error");
            }
            return $.Deferred().reject(xhr).promise();
        });
    }

    function protectView(view) {
        if (!AUTH_VIEWS.includes(view) && !getToken()) {
            location.hash = "#login";
            return false;
        }
        if (AUTH_VIEWS.includes(view) && getToken()) {
            location.hash = "#dashboard";
            return false;
        }
        return true;
    }

    function refreshUserUi() {
        const user = getUser();
        if (user) {
            const name = (user.first_name || "") + " " + (user.last_name || "");
            const initials = ((user.first_name || "?")[0] + (user.last_name || "?")[0]).toUpperCase();
            $("#topbar-user-name").text(name.trim() || user.email);
            $("#topbar-avatar").text(initials);
            $("#nav-login").addClass("d-none");
            $("#nav-logout").removeClass("d-none");
            $("#nav-admin").toggleClass("d-none", !isAdmin());
        } else {
            $("#topbar-user-name").text("Guest");
            $("#topbar-avatar").text("?");
            $("#nav-login").removeClass("d-none");
            $("#nav-logout").addClass("d-none");
            $("#nav-admin").addClass("d-none");
        }
    }

    function formatMoney(v) { return "$" + Number(v || 0).toFixed(2); }

    // ---------- Auth ----------
    $(document).on("submit", "#login-form", function (e) {
        e.preventDefault();
        api("POST", "/auth/login", { email: $("#login-email").val().trim(), password: $("#login-password").val() })
            .done(function (res) { setSession(res.data); refreshUserUi(); location.hash = "#dashboard"; notify("Logged in."); });
    });

    $(document).on("submit", "#register-form", function (e) {
        e.preventDefault();
        const pass = $("#register-password").val();
        if (pass !== $("#register-confirm").val()) { notify("Passwords do not match.", "error"); return; }
        api("POST", "/auth/register", {
            first_name: $("#register-first-name").val().trim(),
            last_name: $("#register-last-name").val().trim(),
            email: $("#register-email").val().trim(),
            password: pass,
            phone: $("#register-phone").val().trim() || null
        }).done(function (res) { setSession(res.data); refreshUserUi(); location.hash = "#dashboard"; notify("Account created."); });
    });

    $(document).on("click", "#nav-logout", function (e) {
        e.preventDefault(); clearSession(); refreshUserUi(); location.hash = "#login"; notify("Logged out.");
    });

    // ---------- Dashboard ----------
    function loadDashboard() {
        const user = getUser();
        if (user) $("#dashboard-welcome").text("Welcome back, " + (user.first_name || "user") + " - here is how the store is doing today.");
        const requests = [api("GET", "/products"), api("GET", "/orders")];
        if (isAdmin()) requests.push(api("GET", "/users"));
        Promise.allSettled(requests).then(function (results) {
            const products = results[0].status === "fulfilled" ? (results[0].value.data || []) : [];
            const orders = results[1].status === "fulfilled" ? (results[1].value.data || []) : [];
            const users = (isAdmin() && results[2] && results[2].status === "fulfilled") ? (results[2].value.data || []) : [];
            const revenue = orders.reduce((sum, o) => sum + Number(o.total || 0), 0);
            $("#stat-revenue").text(formatMoney(revenue));
            $("#stat-orders").text(orders.length);
            $("#stat-products").text(products.length);
            $("#stat-customers").text(isAdmin() ? users.length : "-");
            const rows = orders.slice(-5).reverse().map(o => `
                <tr><td class="fw-semibold">#${o.id}</td><td>${(o.created_at || "").slice(0,10)}</td><td>${o.user_id}</td><td>${formatMoney(o.total)}</td><td><span class="badge text-bg-secondary">${o.status}</span></td></tr>`).join("");
            $("#dashboard-orders-body").html(rows || '<tr><td colspan="5" class="text-muted">No orders yet.</td></tr>');
        });
    }

    // ---------- Products / Categories ----------
    let categoriesCache = [];
    function categoryName(id) { const c = categoriesCache.find(x => Number(x.id) === Number(id)); return c ? c.name : id; }

    function loadCategories() {
        return api("GET", "/categories").done(function (res) {
            categoriesCache = res.data || [];
            const options = '<option value="">Select category</option>' + categoriesCache.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
            $("#product-category-id").html(options);
            const list = categoriesCache.map(c => `
                <tr><td>${c.id}</td><td>${c.name}</td>
                <td class="text-end admin-only">
                    <button class="btn btn-sm btn-outline-secondary me-1" data-edit-category="${c.id}" data-name="${c.name}">Edit</button>
                    <button class="btn btn-sm btn-outline-danger" data-delete-category="${c.id}">Delete</button>
                </td></tr>`).join("");
            $("#categories-body").html(list || '<tr><td colspan="3" class="text-muted">No categories.</td></tr>');
            applyRoleUi();
        });
    }

    function loadProducts() {
        return api("GET", "/products").done(function (res) {
            const products = res.data || [];
            const cards = products.map(p => `
                <div class="col-6 col-md-4 col-xl-3">
                  <div class="card product-card h-100">
                    <div class="product-banner cat-sneakers"><i class="bi bi-bag"></i></div>
                    <div class="card-body d-flex flex-column">
                      <span class="product-brand">${p.brand || ""}</span>
                      <h6 class="product-name">${p.name || ""}</h6>
                      <div class="product-meta mb-2">${categoryName(p.category_id)} | Stock: ${p.stock}</div>
                      <div class="d-flex justify-content-between align-items-center mt-auto">
                        <span class="price">${formatMoney(p.price)}</span>
                        <a href="#product-details?id=${p.id}" class="btn btn-sm btn-primary">View</a>
                      </div>
                    </div>
                  </div>
                </div>`).join("");
            $("#products-list").html(cards || '<div class="col-12 text-muted">No products found.</div>');
            const rows = products.map(p => `
                <tr><td>${p.id}</td><td>${p.name}</td><td>${p.brand}</td><td>${categoryName(p.category_id)}</td><td>${formatMoney(p.price)}</td><td>${p.stock}</td>
                <td class="text-end admin-only">
                  <button class="btn btn-sm btn-outline-secondary me-1" data-edit-product='${JSON.stringify(p).replace(/'/g, "&apos;")}'>Edit</button>
                  <button class="btn btn-sm btn-outline-danger" data-delete-product="${p.id}">Delete</button>
                </td></tr>`).join("");
            $("#products-admin-body").html(rows || '<tr><td colspan="7" class="text-muted">No products.</td></tr>');
            applyRoleUi();
        });
    }

    $(document).on("submit", "#category-form", function (e) {
        e.preventDefault(); if (!isAdmin()) return;
        const id = $("#category-id").val();
        const payload = { name: $("#category-name").val().trim() };
        const req = id ? api("PUT", "/categories/" + id, payload) : api("POST", "/categories", payload);
        req.done(function () { $("#category-form")[0].reset(); $("#category-id").val(""); notify("Category saved."); loadCategories().then(loadProducts); });
    });
    $(document).on("click", "[data-edit-category]", function () {
        $("#category-id").val($(this).data("edit-category")); $("#category-name").val($(this).data("name"));
    });
    $(document).on("click", "[data-delete-category]", function () {
        if (!confirm("Delete this category?")) return;
        api("DELETE", "/categories/" + $(this).data("delete-category")).done(function () { notify("Category deleted."); loadCategories().then(loadProducts); });
    });
    $(document).on("click", "#category-reset", function () { $("#category-form")[0].reset(); $("#category-id").val(""); });

    $(document).on("submit", "#product-form", function (e) {
        e.preventDefault(); if (!isAdmin()) return;
        const id = $("#product-id").val();
        const payload = {
            category_id: Number($("#product-category-id").val()),
            name: $("#product-name").val().trim(),
            brand: $("#product-brand").val().trim(),
            description: $("#product-description").val().trim(),
            price: Number($("#product-price").val()),
            stock: Number($("#product-stock").val())
        };
        const req = id ? api("PUT", "/products/" + id, payload) : api("POST", "/products", payload);
        req.done(function () { $("#product-form")[0].reset(); $("#product-id").val(""); notify("Product saved."); loadProducts(); loadDashboard(); });
    });
    $(document).on("click", "[data-edit-product]", function () {
        const p = $(this).data("edit-product");
        $("#product-id").val(p.id); $("#product-category-id").val(p.category_id); $("#product-name").val(p.name);
        $("#product-brand").val(p.brand); $("#product-description").val(p.description || ""); $("#product-price").val(p.price); $("#product-stock").val(p.stock);
        window.scrollTo(0, 0);
    });
    $(document).on("click", "[data-delete-product]", function () {
        if (!confirm("Delete this product?")) return;
        api("DELETE", "/products/" + $(this).data("delete-product")).done(function () { notify("Product deleted."); loadProducts(); loadDashboard(); });
    });
    $(document).on("click", "#product-reset", function () { $("#product-form")[0].reset(); $("#product-id").val(""); });
    // ---------- Product details + cart ----------
    let currentProduct = null;
    function getCart() { try { return JSON.parse(localStorage.getItem("cart") || "[]"); } catch (e) { return []; } }
    function saveCart(cart) { localStorage.setItem("cart", JSON.stringify(cart)); renderCart(); }
    function cartTotal(cart) { return cart.reduce((s, i) => s + Number(i.unit_price) * Number(i.quantity), 0); }

    function loadProductDetails() {
        const id = new URLSearchParams((location.hash.split("?")[1] || "")).get("id");
        if (!id) { $("#product-details-card").html("<p class='text-muted'>No product selected.</p>"); return; }
        api("GET", "/products/" + id).done(function (res) {
            const p = res.data;
            currentProduct = p;
            $("#product-details-card").html(`
              <div class="row g-4">
                <div class="col-lg-5"><div class="product-banner product-banner-lg cat-sneakers"><i class="bi bi-bag"></i></div></div>
                <div class="col-lg-7">
                  <span class="product-brand">${p.brand || ""}</span>
                  <h2 class="page-title mt-1">${p.name || ""}</h2>
                  <div class="d-flex align-items-center gap-3 my-2">
                    <span class="product-meta">${categoryName(p.category_id)}</span>
                    <span class="product-meta">${p.stock} in stock</span>
                  </div>
                  <div class="price fs-3 my-3">${formatMoney(p.price)}</div>
                  <p class="text-muted">${p.description || "No description."}</p>
                  <div class="mb-3"><label class="form-label fw-semibold" for="detail-size">Size</label><input id="detail-size" class="form-control" style="max-width:140px" value="42"></div>
                  <div class="d-flex align-items-center gap-3 mb-4">
                    <label class="form-label fw-semibold mb-0" for="detail-qty">Quantity</label>
                    <input type="number" class="form-control" id="detail-qty" value="1" min="1" style="width: 100px;">
                  </div>
                  <button id="add-to-cart-btn" class="btn btn-primary btn-lg"><i class="bi bi-cart-plus"></i> Add to cart</button>
                  <a href="#products" class="btn btn-outline-secondary btn-lg">Back</a>
                </div>
              </div>`);
        });
    }

    $(document).on("click", "#add-to-cart-btn", function () {
        const p = currentProduct;
        if (!p) { notify("Product not loaded.", "error"); return; }
        const qty = Math.max(1, Number($("#detail-qty").val() || 1));
        const size = ($("#detail-size").val() || "42").trim();
        const cart = getCart();
        const existing = cart.find(i => Number(i.product_id) === Number(p.id) && i.size === size);
        if (existing) existing.quantity += qty;
        else cart.push({ product_id: p.id, name: p.name, size: size, quantity: qty, unit_price: Number(p.price) });
        saveCart(cart);
        notify("Added to cart.");
        location.hash = "#cart";
    });

    function renderCart() {
        const cart = getCart();
        const rows = cart.map((item, idx) => `
            <tr><td class="fw-semibold">${item.name}</td><td>${item.size}</td><td>${item.quantity}</td>
            <td class="text-end">${formatMoney(item.unit_price * item.quantity)}</td>
            <td class="text-end"><button class="btn btn-sm btn-link text-danger p-0" data-remove-cart="${idx}"><i class="bi bi-trash"></i></button></td></tr>`).join("");
        $("#cart-body").html(rows || '<tr><td colspan="5" class="text-muted">Your cart is empty.</td></tr>');
        $("#cart-subtotal").text(formatMoney(cartTotal(cart)));
        $("#cart-total").text(formatMoney(cartTotal(cart)));
    }

    $(document).on("click", "[data-remove-cart]", function () {
        const cart = getCart(); cart.splice(Number($(this).data("remove-cart")), 1); saveCart(cart);
    });

    // ---------- Checkout / Orders ----------
    function renderCheckout() {
        const cart = getCart();
        const rows = cart.map(item => `
            <div class="d-flex justify-content-between mb-2">
              <div><div class="fw-semibold">${item.name}</div><div class="small text-muted">Size ${item.size} x ${item.quantity}</div></div>
              <div class="fw-semibold">${formatMoney(item.unit_price * item.quantity)}</div>
            </div>`).join("");
        $("#checkout-items").html(rows || '<p class="text-muted">Cart is empty.</p>');
        $("#checkout-subtotal").text(formatMoney(cartTotal(cart)));
        $("#checkout-total").text(formatMoney(cartTotal(cart)));
    }

    $(document).on("click", "#place-order-btn", function (e) {
        e.preventDefault();
        const cart = getCart();
        if (cart.length === 0) { notify("Cart is empty.", "error"); return; }
        const user = getUser();
        const total = cartTotal(cart);
        api("POST", "/orders", { user_id: user.id, status: "pending", total: total }).done(function (res) {
            const order = res.data;
            const requests = cart.map(item => api("POST", "/order-items", {
                order_id: order.id, product_id: item.product_id, size: item.size, quantity: Number(item.quantity), unit_price: Number(item.unit_price)
            }));
            Promise.all(requests).then(function () {
                saveCart([]);
                notify("Order placed.");
                location.hash = "#orders";
            });
        });
    });

    function loadOrders() {
        api("GET", "/orders").done(function (res) {
            const orders = res.data || [];
            const rows = orders.map(o => `
                <tr><td class="fw-semibold">#${o.id}</td><td>${(o.created_at || "").slice(0,10)}</td><td>${o.user_id}</td><td>${formatMoney(o.total)}</td>
                <td><span class="badge text-bg-secondary">${o.status}</span></td>
                <td class="text-end admin-only">
                  <select class="form-select form-select-sm d-inline-block w-auto me-1" id="order-status-${o.id}">
                    ${["pending","paid","shipped","delivered","cancelled"].map(s => `<option value="${s}" ${o.status===s?"selected":""}>${s}</option>`).join("")}
                  </select>
                  <button class="btn btn-sm btn-outline-secondary me-1" data-update-order="${o.id}" data-user="${o.user_id}" data-total="${o.total}">Save</button>
                  <button class="btn btn-sm btn-outline-danger" data-delete-order="${o.id}">Delete</button>
                </td></tr>`).join("");
            $("#orders-body").html(rows || '<tr><td colspan="6" class="text-muted">No orders found.</td></tr>');
            applyRoleUi();
        });
        loadOrderItems();
    }

    $(document).on("click", "[data-update-order]", function () {
        const id = $(this).data("update-order");
        api("PUT", "/orders/" + id, { user_id: Number($(this).data("user")), status: $("#order-status-" + id).val(), total: Number($(this).data("total")) })
            .done(function () { notify("Order updated."); loadOrders(); loadDashboard(); });
    });
    $(document).on("click", "[data-delete-order]", function () {
        if (!confirm("Delete this order?")) return;
        api("DELETE", "/orders/" + $(this).data("delete-order")).done(function () { notify("Order deleted."); loadOrders(); loadDashboard(); });
    });

    function loadOrderItems() {
        if (!isAdmin()) { $("#order-items-body").html('<tr><td colspan="7" class="text-muted">Admin only.</td></tr>'); return; }
        api("GET", "/order-items").done(function (res) {
            const rows = (res.data || []).map(i => `
                <tr><td>${i.id}</td><td>${i.order_id}</td><td>${i.product_id}</td><td>${i.size}</td><td>${i.quantity}</td><td>${formatMoney(i.unit_price)}</td>
                <td class="text-end">
                  <button class="btn btn-sm btn-outline-secondary me-1" data-edit-order-item='${JSON.stringify(i).replace(/'/g, "&apos;")}'>Edit</button>
                  <button class="btn btn-sm btn-outline-danger" data-delete-order-item="${i.id}">Delete</button>
                </td></tr>`).join("");
            $("#order-items-body").html(rows || '<tr><td colspan="7" class="text-muted">No order items.</td></tr>');
        });
    }

    $(document).on("submit", "#order-item-form", function (e) {
        e.preventDefault(); if (!isAdmin()) return;
        const id = $("#order-item-id").val();
        const payload = {
            order_id: Number($("#order-item-order-id").val()),
            product_id: Number($("#order-item-product-id").val()),
            size: $("#order-item-size").val().trim(),
            quantity: Number($("#order-item-quantity").val()),
            unit_price: Number($("#order-item-unit-price").val())
        };
        const req = id ? api("PUT", "/order-items/" + id, payload) : api("POST", "/order-items", payload);
        req.done(function () { $("#order-item-form")[0].reset(); $("#order-item-id").val(""); notify("Order item saved."); loadOrderItems(); });
    });
    $(document).on("click", "[data-edit-order-item]", function () {
        const i = $(this).data("edit-order-item");
        $("#order-item-id").val(i.id); $("#order-item-order-id").val(i.order_id); $("#order-item-product-id").val(i.product_id);
        $("#order-item-size").val(i.size); $("#order-item-quantity").val(i.quantity); $("#order-item-unit-price").val(i.unit_price);
    });
    $(document).on("click", "[data-delete-order-item]", function () {
        if (!confirm("Delete this order item?")) return;
        api("DELETE", "/order-items/" + $(this).data("delete-order-item")).done(function () { notify("Order item deleted."); loadOrderItems(); });
    });
    $(document).on("click", "#order-item-reset", function () { $("#order-item-form")[0].reset(); $("#order-item-id").val(""); });
    // ---------- Profile ----------
    function loadProfile() {
        api("GET", "/auth/me").done(function (res) {
            const u = res.data;
            $("#profile-name").text((u.first_name || "") + " " + (u.last_name || ""));
            $("#profile-email-text").text(u.email || "");
            $("#profile-role").text(u.role || "");
            $("#profile-avatar").text(((u.first_name || "?")[0] + (u.last_name || "?")[0]).toUpperCase());
            $("#profile-first-name").val(u.first_name || "");
            $("#profile-last-name").val(u.last_name || "");
            $("#profile-email").val(u.email || "");
            $("#profile-phone").val(u.phone || "");
        });
    }

    $(document).on("submit", "#profile-form", function (e) {
        e.preventDefault();
        const user = getUser(); if (!user) return;
        const payload = {
            first_name: $("#profile-first-name").val().trim(),
            last_name: $("#profile-last-name").val().trim(),
            email: $("#profile-email").val().trim(),
            role: user.role
        };
        const phone = $("#profile-phone").val().trim();
        if (phone) payload.phone = phone; else payload.phone = null;
        const pass = $("#profile-password").val();
        if (pass) payload.password = pass;
        api("PUT", "/auth/me", payload).done(function (res) {
            const updated = res.data;
            setSession({ token: getToken(), user: updated });
            refreshUserUi(); loadProfile();
            $("#profile-password").val("");
            notify("Profile updated.");
        });
    });

    // ---------- Admin users ----------
    function loadUsers() {
        if (!isAdmin()) return;
        api("GET", "/users").done(function (res) {
            const rows = (res.data || []).map(u => `
                <tr><td>${u.id}</td><td>${u.first_name || ""} ${u.last_name || ""}</td><td>${u.email}</td><td>${u.role}</td>
                <td class="text-end">
                  <button class="btn btn-sm btn-outline-secondary me-1" data-edit-user='${JSON.stringify(u).replace(/'/g, "&apos;")}'>Edit</button>
                  <button class="btn btn-sm btn-outline-danger" data-delete-user="${u.id}">Delete</button>
                </td></tr>`).join("");
            $("#users-body").html(rows || '<tr><td colspan="5" class="text-muted">No users.</td></tr>');
        });
    }

    $(document).on("submit", "#user-form", function (e) {
        e.preventDefault(); if (!isAdmin()) return;
        const id = $("#user-id").val();
        const payload = {
            first_name: $("#user-first-name").val().trim(),
            last_name: $("#user-last-name").val().trim(),
            email: $("#user-email").val().trim(),
            role: $("#user-role").val()
        };
        const phone = $("#user-phone").val().trim();
        if (phone) payload.phone = phone;
        const pass = $("#user-password").val();
        if (pass) payload.password = pass;
        const req = id ? api("PUT", "/users/" + id, payload) : api("POST", "/users", payload);
        req.done(function () { $("#user-form")[0].reset(); $("#user-id").val(""); notify("User saved."); loadUsers(); loadDashboard(); });
    });
    $(document).on("click", "[data-edit-user]", function () {
        const u = $(this).data("edit-user");
        $("#user-id").val(u.id); $("#user-first-name").val(u.first_name || ""); $("#user-last-name").val(u.last_name || "");
        $("#user-email").val(u.email || ""); $("#user-phone").val(u.phone || ""); $("#user-role").val(u.role || "customer");
    });
    $(document).on("click", "[data-delete-user]", function () {
        if (!confirm("Delete this user?")) return;
        api("DELETE", "/users/" + $(this).data("delete-user")).done(function () { notify("User deleted."); loadUsers(); loadDashboard(); });
    });
    $(document).on("click", "#user-reset", function () { $("#user-form")[0].reset(); $("#user-id").val(""); });

    // ---------- Exchange rates (external API) ----------
    function loadRates() {
        const base = ($("#rate-base").val() || "USD").trim().toUpperCase();
        $("#rates-body").html('<tr><td colspan="2" class="text-muted">Loading...</td></tr>');
        api("GET", "/exchange-rates?base=" + encodeURIComponent(base)).done(function (res) {
            const rates = res.data.rates || {};
            const wanted = ["EUR", "BAM", "GBP", "CHF"];
            const rows = wanted.filter(c => rates[c] !== undefined).map(c => `<tr><td>${c}</td><td>${Number(rates[c]).toFixed(4)}</td></tr>`).join("");
            $("#rates-body").html(rows || '<tr><td colspan="2" class="text-muted">No rates available.</td></tr>');
            $("#rates-date").text(res.data.date || "");
        }).fail(function () {
            $("#rates-body").html('<tr><td colspan="2" class="text-muted">Rates unavailable.</td></tr>');
        });
    }
    $(document).on("click", "#load-rates-btn", loadRates);
    $(document).on("change", "#rate-base", loadRates);

    // ---------- Role/UI helpers ----------
    function applyRoleUi() {
        $(".admin-only").toggle(isAdmin());
        $(".customer-only").toggle(!!getUser());
    }

    function onViewChange() {
        const raw = location.hash.slice(1) || "dashboard";
        const view = raw.split("?")[0];
        if (!protectView(view)) return;
        refreshUserUi();
        $("body").toggleClass("auth-mode", AUTH_VIEWS.includes(view));
        $("#main-nav .nav-link").removeClass("active").filter('[href="#' + view + '"]').addClass("active");
        const title = $('#main-nav .nav-link[href="#' + view + '"]').text().trim() || (view === "product-details" ? "Product details" : "ShoeStore");
        $("#page-title").text(title);
        const sidebar = bootstrap.Offcanvas.getInstance("#sidebar"); if (sidebar) sidebar.hide();
        window.scrollTo(0, 0);

        if (view === "dashboard") loadDashboard();
        if (view === "products") { loadCategories().then(loadProducts); }
        if (view === "product-details") { loadCategories().then(loadProductDetails); }
        if (view === "cart") renderCart();
        if (view === "checkout") { renderCheckout(); loadRates(); }
        if (view === "orders") loadOrders();
        if (view === "profile") { loadProfile(); loadUsers(); }
        applyRoleUi();
    }

    window.addEventListener("hashchange", onViewChange);
    onViewChange();
    refreshUserUi();
    applyRoleUi();
    app.run();
});

