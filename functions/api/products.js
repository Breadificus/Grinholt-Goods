
const DEFAULT_STORE_URL = "https://grinholtgoods.printify.me/";
const DEFAULT_SHOP_TITLE = "GrinholtGoods";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=600, stale-while-revalidate=86400",
      ...headers
    }
  });
}

function normalize(value = "") {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function stripHtml(value = "") {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function categoryFor(product) {
  const text = [
    product.title,
    ...(Array.isArray(product.tags) ? product.tags : [])
  ].join(" ").toLowerCase();

  if (/(hoodie|shirt|t-shirt|tee|sweatshirt|jacket|apparel|clothing)/.test(text)) return ["wear", "Apparel"];
  if (/(cap|hat|sock|phone case|tote|bag|accessor)/.test(text)) return ["accessories", "Accessories"];
  if (/(poster|blanket|mug|candle|towel|pillow|home|living|wall art|canvas)/.test(text)) return ["home", "Home & Living"];
  return ["all", "Grinholt Goods"];
}

function priceFor(product) {
  const variants = Array.isArray(product.variants)
    ? product.variants.filter(v => v.is_enabled !== false && typeof v.price === "number")
    : [];

  if (!variants.length) return "";
  const min = Math.min(...variants.map(v => v.price));
  const max = Math.max(...variants.map(v => v.price));
  const fmt = cents => `$${(cents / 100).toFixed(2)}`;
  return min === max ? fmt(min) : `From ${fmt(min)}`;
}

function publicUrlFor(product, storeUrl) {
  const candidates = [];

  if (Array.isArray(product.external)) {
    for (const item of product.external) candidates.push(item?.handle);
  } else if (product.external) {
    candidates.push(product.external.handle);
  }

  const props = product.sales_channel_properties || {};
  candidates.push(
    props.url,
    props.product_url,
    props.handle,
    props.store_url
  );

  const handle = candidates.find(Boolean);
  if (!handle) return storeUrl;

  try {
    return new URL(handle, storeUrl).toString();
  } catch {
    return storeUrl;
  }
}

async function printifyFetch(path, token) {
  return fetch(`https://api.printify.com/v1/${path}`, {
    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/json",
      "User-Agent": "GrinholtGoodsCloudflareCatalog/1.0"
    }
  });
}

export async function onRequestGet(context) {
  const token = context.env.PRINTIFY_TOKEN;
  const preferredTitle = context.env.PRINTIFY_SHOP_TITLE || DEFAULT_SHOP_TITLE;
  const storeUrl = context.env.PRINTIFY_STORE_URL || DEFAULT_STORE_URL;

  if (!token) {
    return json({
      error: "PRINTIFY_TOKEN is not configured.",
      setupRequired: true
    }, 503, { "cache-control": "no-store" });
  }

  try {
    const cache = caches.default;
    const cacheKey = new Request(new URL("/__grinholt-live-catalog-v1", context.request.url).toString());

    const cached = await cache.match(cacheKey);
    if (cached) {
      const body = await cached.json();
      return json({ ...body, cached: true });
    }

    const shopsResponse = await printifyFetch("shops.json", token);
    if (!shopsResponse.ok) {
      return json({ error: "Could not read Printify shops.", status: shopsResponse.status }, 502, { "cache-control": "no-store" });
    }

    const shops = await shopsResponse.json();
    const chosenShop =
      shops.find(shop => normalize(shop.title) === normalize(preferredTitle)) ||
      shops.find(shop => normalize(shop.title).includes(normalize(preferredTitle))) ||
      shops.find(shop => /popup|pop-up/i.test(shop.sales_channel || "")) ||
      shops[0];

    if (!chosenShop) {
      return json({ error: "No Printify shop was found for this token." }, 404, { "cache-control": "no-store" });
    }

    let page = 1;
    let lastPage = 1;
    const allProducts = [];

    do {
      const productResponse = await printifyFetch(`shops/${chosenShop.id}/products.json?limit=50&page=${page}`, token);
      if (!productResponse.ok) {
        return json({ error: "Could not read Printify products.", status: productResponse.status }, 502, { "cache-control": "no-store" });
      }

      const payload = await productResponse.json();
      allProducts.push(...(payload.data || []));
      lastPage = payload.last_page || 1;
      page += 1;
    } while (page <= lastPage && page <= 20);

    const products = allProducts
      .filter(product => product.visible !== false)
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .map(product => {
        const [category, categoryLabel] = categoryFor(product);
        const images = (product.images || [])
          .sort((a, b) => Number(b.is_default) - Number(a.is_default))
          .map(image => image.src)
          .filter(Boolean)
          .slice(0, 4);

        return {
          id: product.id,
          title: product.title,
          description: stripHtml(product.description || ""),
          category,
          categoryLabel,
          price: priceFor(product),
          images,
          url: publicUrlFor(product, storeUrl),
          updatedAt: product.updated_at || product.created_at || null
        };
      });

    const result = {
      shop: {
        id: chosenShop.id,
        title: chosenShop.title,
        salesChannel: chosenShop.sales_channel
      },
      products,
      refreshedAt: new Date().toISOString(),
      cached: false
    };

    const cacheResponse = json(result);
    context.waitUntil(cache.put(cacheKey, cacheResponse.clone()));
    return cacheResponse;
  } catch (error) {
    return json({
      error: "Unexpected catalog sync error.",
      detail: error instanceof Error ? error.message : String(error)
    }, 500, { "cache-control": "no-store" });
  }
}
