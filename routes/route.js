import fs from "fs";
import csv from "csv-parser";
import express from 'express';
import dotenv from "dotenv";
import { randomUUID } from "crypto";
import { toSql } from "pgvector/utils";
import pool from "../configs/db.js";

dotenv.config();

const router = express.Router();

// ✅ Python embedding function
async function getEmbeddingsBatch(texts) {
    const res = await fetch("http://localhost:8000/embed-batch", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ texts })
    });

    const data = await res.json();
    return data.embeddings;
}

// ✅ TEST INSERT ROUTE
router.get("/test-insert", async (req, res) => {
    try {
        const title = "salsa Dress";
        const description = "Colorful salsa dress with intricate embroidery.";
        const tags = ["dance", "dress", "salsa"];
        const price = 1999;

        const text = `${title} ${description} ${tags.join(" ")}`;

        // ✅ FIX: batch function expects array
        const embeddings = await getEmbeddingsBatch([text]);
        const embedding = embeddings[0];

        const vector = `[${embedding.join(",")}]`;

        const query = `
            INSERT INTO products (id, title, description, tags, price, embedding)
            VALUES ($1, $2, $3, $4, $5, $6::vector)
            RETURNING *;
        `;

        const values = [
            randomUUID(),
            title,
            description,
            tags,
            price,
            vector
        ];

        const { rows } = await pool.query(query, values);

        res.json({
            message: "Inserted successfully",
            data: rows
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

router.get("/search", async (req, res) => {
    try {
        const { query } = req.query;

        if (!query) {
            return res.status(400).json({ error: "Query is required" });
        }

        const embeddings = await getEmbeddingsBatch([query]);
        const embedding = embeddings[0];

        const vector = `[${embedding.map(Number).join(",")}]`;

        const sql = `
            SELECT 
                id,
                title,
                description,
                tags,
                price,
                1 - (embedding <=> $1::vector(384)) AS similarity
            FROM products
            WHERE embedding IS NOT NULL
            ORDER BY embedding <=> $1::vector(384)
            LIMIT 5;
        `;

        const { rows } = await pool.query(sql, [vector]);

        return res.json({
            query,
            count: rows.length,
            results: rows
        });

    } catch (err) {
        console.error("SEARCH ERROR:", err);
        return res.status(500).json({ error: err.message });
    }
});

router.get("/upload-csv", async (req, res) => {
    const results = [];

    try {
        console.time("Upload Time ⏱️");

        fs.createReadStream("data/products.csv")
            .pipe(csv())
            .on("data", (row) => results.push(row))
            .on("end", async () => {
                console.log(`CSV Loaded: ${results.length} products`);

                try {
                    // 1️⃣ Build embedding input texts
                    const texts = results.map(item => {
                        const tags = item.tags.split(",");
                        return `${item.title} ${item.description} ${tags.join(" ")}`;
                    });

                    // 2️⃣ Batch embeddings (1 Python call 🚀)
                    const embeddings = await getEmbeddingsBatch(texts);

                    // 3️⃣ Parallel DB inserts ⚡
                    const insertPromises = results.map((item, i) => {
                        const embedding = embeddings[i];
                        const vector = `[${embedding.join(",")}]`;

                        return pool.query(
                            `INSERT INTO products 
                            (id, title, description, tags, price, embedding)
                            VALUES ($1, $2, $3, $4, $5, $6::vector)`,
                            [
                                randomUUID(),
                                item.title,
                                item.description,
                                item.tags.split(","),
                                Number(item.price),
                                vector
                            ]
                        );
                    });

                    await Promise.all(insertPromises);

                    console.timeEnd("Upload Time ⏱️");

                    res.json({
                        message: "CSV upload completed (ULTRA FAST ⚡)",
                        total: results.length,
                        success: results.length
                    });

                } catch (err) {
                    console.error("Batch processing failed:", err);
                    res.status(500).json({ error: err.message });
                }
            });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

export default router;