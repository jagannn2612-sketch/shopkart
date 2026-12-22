const state = {
  dresses: [],
  filtered: [],
  gender: "All",
  category: "All",
  search: "",
  maxPrice: "",
  sort: "featured",
  cart: JSON.parse(localStorage.getItem("shopkart_cart") || "[]"),
  wishlist: JSON.parse(localStorage.getItem("shopkart_wishlist") || "[]"),
};

const els = {
  productGrid: document.getElementById("productGrid"),
  catalogTitle: document.getElementById("catalogTitle"),
  catalogCount: document.getElementById("catalogCount"),
  genderToggle: document.getElementById("genderToggle"),
  categoryNav: document.getElementById("categoryNav"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  priceSelect: document.getElementById("priceSelect"),
  exploreMenBtn: document.getElementById("exploreMenBtn"),
  exploreEveningBtn: document.getElementById("exploreEveningBtn"),
  cartBtn: document.getElementById("cartBtn"),
  cartCount: document.getElementById("cartCount"),
  wishlistBtn: document.getElementById("wishlistBtn"),
  wishlistCount: document.getElementById("wishlistCount"),
  cartDrawer: document.getElementById("cartDrawer"),
  cartBackdrop: document.getElementById("cartBackdrop"),
  closeCartBtn: document.getElementById("closeCartBtn"),
  cartItems: document.getElementById("cartItems"),
  cartSubtotal: document.getElementById("cartSubtotal"),
  shippingNote: document.getElementById("shippingNote"),
  productModal: document.getElementById("productModal"),
  productModalContent: document.getElementById("productModalContent"),
  closeProductModal: document.getElementById("closeProductModal"),
  openCheckoutBtn: document.getElementById("openCheckoutBtn"),
  checkoutModal: document.getElementById("checkoutModal"),
  closeCheckoutModal: document.getElementById("closeCheckoutModal"),
  checkoutForm: document.getElementById("checkoutForm"),
  checkoutTotal: document.getElementById("checkoutTotal"),
  orderConfirmation: document.getElementById("orderConfirmation"),
  toast: document.getElementById("toast"),
};

function formatPrice(val) {
  return `$${Number(val).toFixed(2)}`;
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => els.toast.classList.remove("show"), 2400);
}

function persistState() {
  localStorage.setItem("shopkart_cart", JSON.stringify(state.cart));
  localStorage.setItem("shopkart_wishlist", JSON.stringify(state.wishlist));
  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  els.cartCount.textContent = totalQty;
  els.wishlistCount.textContent = state.wishlist.length;
}

async function loadDresses() {
  const res = await fetch("/api/dresses");
  state.dresses = await res.json();
  applyFilters();
}

function applyFilters() {
  let list = [...state.dresses];
  if (state.gender !== "All") {
    list = list.filter((d) => (d.gender || "Women") === state.gender);
  }
  if (state.category !== "All") {
    list = list.filter((d) => d.category === state.category);
  }
  if (state.search.trim()) {
    const q = state.search.toLowerCase();
    list = list.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.fabric.toLowerCase().includes(q) ||
        (d.gender || "").toLowerCase().includes(q)
    );
  }
  if (state.maxPrice) {
    list = list.filter((d) => d.price <= Number(state.maxPrice));
  }
  if (state.sort === "price-asc") list.sort((a, b) => a.price - b.price);
  if (state.sort === "price-desc") list.sort((a, b) => b.price - a.price);
  if (state.sort === "rating") list.sort((a, b) => b.rating - a.rating);

  state.filtered = list;
  const genderPrefix = state.gender === "All" ? "" : `${state.gender}'s `;
  const catLabel = state.category === "All" ? "Collection" : state.category;
  els.catalogTitle.textContent = state.gender === "All" && state.category === "All" ? "All Dresses & Menswear" : `${genderPrefix}${catLabel}`;
  els.catalogCount.textContent = `${list.length} ${list.length === 1 ? "piece" : "pieces"} found`;
  renderProducts();
}

function renderProducts() {
  if (state.filtered.length === 0) {
    els.productGrid.innerHTML = `<p class="muted" style="grid-column: 1 / -1; text-align: center; padding: 48px 0;">No dresses match your current filters. Try clearing your search or category.</p>`;
    return;
  }

  els.productGrid.innerHTML = state.filtered
    .map((d) => {
      const wished = state.wishlist.includes(d.id);
      return `
        <article class="product-card">
          <div class="product-img-wrap" data-view="${d.id}">
            <img src="${d.image}" alt="${d.name}" loading="lazy" />
            ${d.badge ? `<span class="product-badge">${d.badge}</span>` : ""}
            <button class="wish-toggle ${wished ? "active" : ""}" data-wish="${d.id}" aria-label="Save to wishlist">
              ${wished ? "♥" : "♡"}
            </button>
          </div>
          <div class="product-info">
            <span class="product-cat">${d.category}</span>
            <h3 class="product-title" data-view="${d.id}">${d.name}</h3>
            <div class="product-meta">
              <div class="price">
                ${formatPrice(d.price)}
                ${d.originalPrice ? `<span class="price-old">${formatPrice(d.originalPrice)}</span>` : ""}
              </div>
              <span class="rating">★ ${d.rating}</span>
            </div>
            <button class="quick-add" data-add="${d.id}">Add to Bag</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function addToCart(dressId, size, color) {
  const dress = state.dresses.find((d) => d.id === dressId);
  if (!dress) return;
  const chosenSize = size || dress.sizes[1] || dress.sizes[0];
  const chosenColor = color || dress.colors[0];

  const existing = state.cart.find(
    (item) => item.id === dressId && item.size === chosenSize && item.color === chosenColor
  );
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      id: dress.id,
      name: dress.name,
      price: dress.price,
      image: dress.image,
      size: chosenSize,
      color: chosenColor,
      qty: 1,
    });
  }
  persistState();
  renderCart();
  showToast(`Added ${dress.name} (${chosenSize}) to bag`);
}

function openProductModal(dressId) {
  const d = state.dresses.find((item) => item.id === dressId);
  if (!d) return;
  let selectedSize = d.sizes[1] || d.sizes[0];
  let selectedColor = d.colors[0];

  els.productModalContent.innerHTML = `
    <img src="${d.image}" alt="${d.name}" class="modal-img" />
    <div class="modal-details">
      <span class="product-cat">${d.category} &bull; ${d.fabric}</span>
      <h2>${d.name}</h2>
      <div class="price" style="font-size: 20px; margin-bottom: 12px;">
        ${formatPrice(d.price)}
        ${d.originalPrice ? `<span class="price-old">${formatPrice(d.originalPrice)}</span>` : ""}
      </div>
      <p class="muted" style="margin-bottom: 18px;">${d.description}</p>
      <strong class="small">Select Size</strong>
      <div class="size-group" id="modalSizes">
        ${d.sizes.map((s) => `<button type="button" class="chip ${s === selectedSize ? "active" : ""}" data-size="${s}">${s}</button>`).join("")}
      </div>
      <strong class="small">Select Color</strong>
      <div class="color-group" id="modalColors">
        ${d.colors.map((c) => `<button type="button" class="chip ${c === selectedColor ? "active" : ""}" data-color="${c}">${c}</button>`).join("")}
      </div>
      <button class="btn btn-primary btn-block" id="modalAddBtn">Add to Bag — ${formatPrice(d.price)}</button>
    </div>
  `;

  els.productModal.hidden = false;

  els.productModalContent.querySelectorAll("[data-size]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedSize = btn.dataset.size;
      els.productModalContent.querySelectorAll("[data-size]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  els.productModalContent.querySelectorAll("[data-color]").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedColor = btn.dataset.color;
      els.productModalContent.querySelectorAll("[data-color]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  document.getElementById("modalAddBtn").addEventListener("click", () => {
    addToCart(d.id, selectedSize, selectedColor);
    els.productModal.hidden = true;
    openCart();
  });
}

function renderCart() {
  if (state.cart.length === 0) {
    els.cartItems.innerHTML = `<p class="muted" style="text-align:center; padding: 48px 0;">Your shopping bag is empty.</p>`;
    els.cartSubtotal.textContent = "$0.00";
    els.shippingNote.textContent = "Add $120 for free express shipping";
    els.openCheckoutBtn.disabled = true;
    return;
  }

  els.openCheckoutBtn.disabled = false;
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  els.cartSubtotal.textContent = formatPrice(subtotal);
  els.shippingNote.textContent =
    subtotal >= 120
      ? "You unlocked complimentary express shipping!"
      : `Add ${formatPrice(120 - subtotal)} more for free express shipping`;

  els.cartItems.innerHTML = state.cart
    .map(
      (item, idx) => `
        <div class="cart-item">
          <img src="${item.image}" alt="${item.name}" />
          <div class="cart-item-info">
            <h4>${item.name}</h4>
            <p class="muted small">${item.color} &bull; Size ${item.size}</p>
            <div class="price" style="font-size:14px; margin-top:4px;">${formatPrice(item.price * item.qty)}</div>
            <div class="qty-controls">
              <button type="button" data-dec="${idx}">−</button>
              <span>${item.qty}</span>
              <button type="button" data-inc="${idx}">+</button>
            </div>
            <button type="button" class="remove-link" data-rem="${idx}">Remove</button>
          </div>
        </div>
      `
    )
    .join("");
}

function openCart() {
  renderCart();
  els.cartDrawer.classList.add("open");
  els.cartDrawer.setAttribute("aria-hidden", "false");
  els.cartBackdrop.hidden = false;
}

function closeCart() {
  els.cartDrawer.classList.remove("open");
  els.cartDrawer.setAttribute("aria-hidden", "true");
  els.cartBackdrop.hidden = true;
}

// Event Listeners
els.categoryNav.addEventListener("click", (e) => {
  const btn = e.target.closest(".nav-link");
  if (!btn) return;
  state.category = btn.dataset.category;
  els.categoryNav.querySelectorAll(".nav-link").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  applyFilters();
});

els.genderToggle.addEventListener("click", (e) => {
  const btn = e.target.closest(".gender-btn");
  if (!btn) return;
  state.gender = btn.dataset.gender;
  els.genderToggle.querySelectorAll(".gender-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  applyFilters();
});

els.exploreMenBtn.addEventListener("click", () => {
  state.gender = "Men";
  state.category = "All";
  els.genderToggle.querySelectorAll(".gender-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.gender === "Men");
  });
  els.categoryNav.querySelectorAll(".nav-link").forEach((b) => {
    b.classList.toggle("active", b.dataset.category === "All");
  });
  applyFilters();
  document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
});

els.exploreEveningBtn.addEventListener("click", () => {
  state.category = "Evening";
  els.categoryNav.querySelectorAll(".nav-link").forEach((b) => {
    b.classList.toggle("active", b.dataset.category === "Evening");
  });
  applyFilters();
  document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
});

els.searchInput.addEventListener("input", (e) => {
  state.search = e.target.value;
  applyFilters();
});

els.sortSelect.addEventListener("change", (e) => {
  state.sort = e.target.value;
  applyFilters();
});

els.priceSelect.addEventListener("change", (e) => {
  state.maxPrice = e.target.value;
  applyFilters();
});

els.productGrid.addEventListener("click", (e) => {
  const wishBtn = e.target.closest("[data-wish]");
  if (wishBtn) {
    const id = wishBtn.dataset.wish;
    if (state.wishlist.includes(id)) {
      state.wishlist = state.wishlist.filter((w) => w !== id);
      showToast("Removed from wishlist");
    } else {
      state.wishlist.push(id);
      showToast("Saved to wishlist");
    }
    persistState();
    renderProducts();
    return;
  }

  const addBtn = e.target.closest("[data-add]");
  if (addBtn) {
    addToCart(addBtn.dataset.add);
    return;
  }

  const viewTarget = e.target.closest("[data-view]");
  if (viewTarget) {
    openProductModal(viewTarget.dataset.view);
  }
});

els.cartItems.addEventListener("click", (e) => {
  if (e.target.dataset.inc !== undefined) {
    state.cart[e.target.dataset.inc].qty += 1;
  } else if (e.target.dataset.dec !== undefined) {
    const idx = e.target.dataset.dec;
    state.cart[idx].qty -= 1;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  } else if (e.target.dataset.rem !== undefined) {
    state.cart.splice(e.target.dataset.rem, 1);
  } else {
    return;
  }
  persistState();
  renderCart();
});

els.cartBtn.addEventListener("click", openCart);
els.closeCartBtn.addEventListener("click", closeCart);
els.cartBackdrop.addEventListener("click", closeCart);
els.closeProductModal.addEventListener("click", () => (els.productModal.hidden = true));
els.productModal.addEventListener("click", (e) => {
  if (e.target === els.productModal) els.productModal.hidden = true;
});

els.openCheckoutBtn.addEventListener("click", () => {
  closeCart();
  const total = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  els.checkoutTotal.textContent = formatPrice(total);
  els.orderConfirmation.hidden = true;
  els.checkoutForm.hidden = false;
  els.checkoutModal.hidden = false;
});

els.closeCheckoutModal.addEventListener("click", () => (els.checkoutModal.hidden = true));
els.checkoutModal.addEventListener("click", (e) => {
  if (e.target === els.checkoutModal) els.checkoutModal.hidden = true;
});

els.checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(els.checkoutForm);
  const total = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer: {
        name: fd.get("name"),
        email: fd.get("email"),
        address: fd.get("address"),
      },
      items: state.cart,
      total,
    }),
  });

  if (res.ok) {
    const order = await res.json();
    state.cart = [];
    persistState();
    renderCart();
    els.checkoutForm.hidden = true;
    els.orderConfirmation.hidden = false;
    els.orderConfirmation.innerHTML = `
      <strong>Order Confirmed! (${order.id})</strong><br/>
      Thank you, ${order.customer.name}. Your order of <strong>${formatPrice(order.total)}</strong> has been received and saved.
    `;
    els.checkoutForm.reset();
    showToast("Order placed successfully!");
  } else {
    showToast("Could not place order. Please try again.");
  }
});

// Initialize
persistState();
loadDresses();
