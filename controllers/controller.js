  // ENV
const SHOPIFY_WEBHOOK_SECRET = process.env.SHOPIFY_WEBHOOK_SECRET;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
// const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Clients
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
// const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

/**
 * 🔐 Verify Shopify webhook
 */
function verifyWebhook(req) {
  const hmac = req.headers["x-shopify-hmac-sha256"];
  const digest = crypto
    .createHmac("sha256", SHOPIFY_WEBHOOK_SECRET)
    .update(req.body, "utf8")
    .digest("base64");

  return crypto.timingSafeEqual(
    Buffer.from(hmac, "utf8"),
    Buffer.from(digest, "utf8")
  );
}

/**
 * 🧠 Build embedding text
 */
function buildProductText(product) {
  const title = product.title || "";
  const description = product.body_html || "";
  const tags = product.tags || "";
  const vendor = product.vendor || "";
  const productType = product.product_type || "";

  return `
Title: ${title}
Vendor: ${vendor}
Category: ${productType}
Tags: ${tags}
Description: ${description}
`;
}

/**
 * 📦 Extract useful fields
 */
function extractProductData(product) {
  return {
    id: product.id.toString(),
    title: product.title,
    description: product.body_html,
    tags: product.tags ? product.tags.split(",").map(t => t.trim()) : [],
    price: product.variants?.[0]?.price || null
  };
}

export const handleProductUpdate = async (req, res) => {
  try {
    // 1. Verify webhook
    if (!verifyWebhook(req)) {
      return res.status(401).send("Unauthorized");
    }

    const product = JSON.parse(req.body.toString("utf8"));

    // 2. Extract data
    const productData = extractProductData(product);

    // 3. Build embedding text
    const text = buildProductText(product);

    // 4. Generate embedding
    const embedding = new Array(1536).fill(0.1);

    // 5. Store in Supabase (UPSERT)
    const { error } = await supabase.from("products").upsert({
      id: productData.id,
      title: productData.title,
      description: productData.description,
      tags: productData.tags,
      price: productData.price,
      embedding
    });

    if (error) {
      console.error("Supabase error:", error);
      return res.status(500).send("DB error");
    }

    console.log("✅ Product stored:", productData.id);

    res.status(200).send("OK");
  } catch (err) {
    console.error("❌ Webhook error:", err);
    res.status(500).send("Server error");
  }
};