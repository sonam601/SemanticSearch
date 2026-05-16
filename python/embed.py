import sys
import json
from sentence_transformers import SentenceTransformer

# Load ONCE (global)
model = SentenceTransformer('all-MiniLM-L6-v2')

text = sys.argv[1]

embedding = model.encode(text)

print(json.dumps(embedding.tolist()))