require("dotenv").config();
const express   = require("express");
const cors      = require("cors");
const mongoose  = require("mongoose");
const multer    = require("multer");
const cloudinary = require("cloudinary").v2;
const Product   = require("./models/Product");

const app = express();
app.use(cors());
app.use(express.json());

// ─── DB ───────────────────────────────────────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.error("❌ MongoDB error:", err));

// ─── Cloudinary ───────────────────────────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key:    process.env.API_KEY,
  api_secret: process.env.API_SECRET,
});

// ─── Multer (memory — no temp disk files) ────────────────────────────────────
const storage = multer.memoryStorage();
const upload  = multer({ storage });

// Helper: upload buffer straight to Cloudinary
const uploadToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "ivera" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });

// ─── GET all products ─────────────────────────────────────────────────────────
app.get("/api/products", async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── GET single product by ID  ←  needed for /product/:id page ───────────────
app.get("/api/products/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── POST — add new product ───────────────────────────────────────────────────
app.post("/api/products", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Image is required" });

    const result  = await uploadToCloudinary(req.file.buffer);
    const product = new Product({
      name:        req.body.name,
      price:       req.body.price,
      description: req.body.description,
      category:    req.body.category,
      image:       result.secure_url,
    });

    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PUT — update product ─────────────────────────────────────────────────────
app.put("/api/products/:id", upload.single("image"), async (req, res) => {
  try {
    const updateData = {
      name:        req.body.name,
      price:       req.body.price,
      category:    req.body.category,
      description: req.body.description,
    };

    if (req.file) {
      const result   = await uploadToCloudinary(req.file.buffer);
      updateData.image = result.secure_url;
    }

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    );
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── DELETE product ───────────────────────────────────────────────────────────
app.delete("/api/products/:id", async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json({ message: "Product deleted", id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));