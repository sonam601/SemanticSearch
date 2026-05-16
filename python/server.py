import uvicorn
from fastapi import FastAPI
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer

app = FastAPI()

# ✅ Load model ONCE
model = SentenceTransformer('all-MiniLM-L6-v2')

# Request schema
class TextRequest(BaseModel):
    text: str

class BatchRequest(BaseModel):
    texts: list[str]

# 🔹 Single embedding
@app.post("/embed")
def embed(req: TextRequest):
    embedding = model.encode(req.text).tolist()
    return {"embedding": embedding}

# 🔹 Batch embedding (VERY IMPORTANT 🚀)
@app.post("/embed-batch")
def embed_batch(req: BatchRequest):
    embeddings = model.encode(req.texts).tolist()
    return {"embeddings": embeddings}

# Run server
if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)