
const POPUP_STORE = "https://grinholtgoods.printify.me/";

const fallbackProducts = [
  {
    id: "29464871",
    title: "Adventure Cabin Coffee Mug",
    description: "A glossy 11 oz mug with engraved-style mountain, lake and cabin artwork.",
    category: "home",
    categoryLabel: "Home & Living",
    price: "$15.38",
    images: ["assets/images/mug.webp"],
    url: `${POPUP_STORE}product/29464871`
  },
  {
    id: "29452725",
    title: "Cozy Cabin Velveteen Blanket",
    description: "A soft winter-night throw with a richly detailed cabin and forest scene.",
    category: "home",
    categoryLabel: "Home & Living",
    price: "$42.99",
    images: ["assets/images/velveteen.webp"],
    url: `${POPUP_STORE}product/29452725`
  },
  {
    id: "29354965",
    title: "Mountain Lake Framed Poster",
    description: "Gallery-ready alpine wall art with a pinewood frame and protective acrylic.",
    category: "home",
    categoryLabel: "Wall Art",
    price: "$31.90",
    images: ["assets/images/poster.webp"],
    url: `${POPUP_STORE}product/29354965`
  },
  {
    id: "29354474",
    title: "Mountain Silhouette Crew Socks",
    description: "Cushioned everyday socks with a quiet mountain-and-tree motif.",
    category: "accessories",
    categoryLabel: "Accessories",
    price: "$14.91",
    images: ["assets/images/socks.webp"],
    url: `${POPUP_STORE}product/29354474`
  },
  {
    id: "29354040",
    title: "Mountain Lake Sherpa Blanket",
    description: "A warm sherpa-backed throw featuring a muted, painterly alpine landscape.",
    category: "home",
    categoryLabel: "Home & Living",
    price: "$39.55",
    images: ["assets/images/sherpa.webp"],
    url: `${POPUP_STORE}product/29354040`
  },
  {
    id: "29353581",
    title: "Minimal Mountain Sunrise Dad Cap",
    description: "A relaxed low-profile cotton cap with understated mountain embroidery.",
    category: "accessories",
    categoryLabel: "Accessories",
    price: "$25.83",
    images: ["assets/images/cap.webp"],
    url: `${POPUP_STORE}product/29353581`
  },
  {
    id: "29353360",
    title: "Minimal Mountain Hoodie",
    description: "A soft medium-weight layer with a small mountain-and-sun chest emblem.",
    category: "wear",
    categoryLabel: "Apparel",
    price: "$30.45",
    images: ["assets/images/hoodie.webp"],
    url: `${POPUP_STORE}product/29353360`
  }
];

let products = fallbackProducts;
let activeFilter = "all";

const grid = document.querySelector("#product-grid");
const filters = [...document.querySelectorAll(".filter")];
const statusPill = document.querySelector("#catalog-status");
const syncMessage = document.querySelector("#sync-message");
const errorBox = document.querySelector("#catalog-error");

const escapeHtml = value => String(value ?? "")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

function cleanDescription(value) {
  const temp = document.createElement("div");
  temp.innerHTML = value || "";
  return (temp.textContent || "").replace(/\s+/g, " ").trim();
}

function renderProducts() {
  const visible = activeFilter === "all"
    ? products
    : products.filter(product => product.category === activeFilter);

  grid.innerHTML = visible.map((product, index) => {
    const image1 = product.images?.[0] || "assets/images/hero.webp";
    const image2 = product.images?.[1];
    const description = cleanDescription(product.description).slice(0, 150);
    const safeUrl = product.url || POPUP_STORE;

    return `
      <article class="product-card reveal-card" data-tilt>
        <div class="product-image">
          <img class="primary" src="${escapeHtml(image1)}" alt="${escapeHtml(product.title)}" loading="lazy">
          ${image2 ? `<img class="secondary" src="${escapeHtml(image2)}" alt="" loading="lazy">` : ""}
          <span class="product-index">${String(index + 1).padStart(2, "0")}</span>
          <span class="product-badge">${escapeHtml(product.categoryLabel || "Grinholt Goods")}</span>
        </div>
        <div class="product-info">
          <div class="product-meta">
            <span>${escapeHtml(product.categoryLabel || "Collection")}</span>
            <span>Made to order</span>
          </div>
          <h3>${escapeHtml(product.title)}</h3>
          <p>${escapeHtml(description || "Nature-inspired design, made to order through the Grinholt Goods Pop-Up Store.")}</p>
          <div class="product-footer">
            <a class="product-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">View product</a>
            <span class="product-price">${escapeHtml(product.price || "")}</span>
          </div>
        </div>
      </article>
    `;
  }).join("");

  setupRevealObserver();
  setupTilt();
}

function setFilter(filter) {
  activeFilter = filter;
  filters.forEach(button => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderProducts();
}

filters.forEach(button => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

document.querySelectorAll("[data-filter-jump]").forEach(panel => {
  panel.addEventListener("click", () => {
    setFilter(panel.dataset.filterJump);
    document.querySelector("#shop").scrollIntoView({ behavior: "smooth" });
  });
});

async function loadLiveCatalog() {
  try {
    const response = await fetch("/api/products", {
      headers: { "Accept": "application/json" },
      cache: "no-store"
    });

    if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);

    const payload = await response.json();
    if (!Array.isArray(payload.products) || !payload.products.length) {
      throw new Error("No visible products returned");
    }

    products = payload.products;
    statusPill.classList.add("is-live");
    statusPill.innerHTML = "<i></i> Live catalog";
    syncMessage.textContent = payload.cached
      ? "Live catalog connected · refreshed automatically."
      : "Live catalog connected · latest products loaded.";
    errorBox.hidden = true;
    renderProducts();
  } catch (error) {
    console.info("Using local preview catalog:", error.message);
    statusPill.classList.remove("is-live");
    statusPill.innerHTML = "<i></i> Preview catalog";
    syncMessage.textContent = "Showing the built-in preview catalog.";
    errorBox.hidden = false;
  }
}

let revealObserver;
function setupRevealObserver() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll(".reveal-card").forEach(el => el.classList.add("is-visible"));
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
  }

  document.querySelectorAll(".reveal-card:not(.is-visible)").forEach(el => revealObserver.observe(el));
}

function setupTilt() {
  if (matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) return;

  document.querySelectorAll("[data-tilt]").forEach(card => {
    card.onmousemove = event => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(1000px) rotateX(${y * -3.5}deg) rotateY(${x * 4.5}deg) translateY(-5px)`;
    };
    card.onmouseleave = () => {
      card.style.transform = "";
    };
  });
}

const menuButton = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");

menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!open));
  mobileMenu.classList.toggle("is-open", !open);
  document.body.classList.toggle("menu-open", !open);
});

mobileMenu.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    menuButton.setAttribute("aria-expanded", "false");
    mobileMenu.classList.remove("is-open");
    document.body.classList.remove("menu-open");
  });
});

const progress = document.querySelector(".scroll-progress span");
const parallax = document.querySelector("[data-parallax]");

function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  const ratio = max > 0 ? scrollY / max : 0;
  progress.style.width = `${ratio * 100}%`;

  if (parallax && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const factor = Number(parallax.dataset.parallax || 0.1);
    parallax.style.transform = `scale(1.08) translateY(${scrollY * factor}px)`;
  }
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();

if (!matchMedia("(hover: none), (prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".magnetic").forEach(el => {
    el.addEventListener("mousemove", event => {
      const rect = el.getBoundingClientRect();
      el.style.transform = `translate(${(event.clientX - rect.left - rect.width / 2) * .08}px, ${(event.clientY - rect.top - rect.height / 2) * .12}px)`;
    });
    el.addEventListener("mouseleave", () => { el.style.transform = ""; });
  });
}

document.querySelector("#year").textContent = new Date().getFullYear();

renderProducts();
loadLiveCatalog();
