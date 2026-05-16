FROM node:18

RUN apt-get update && apt-get install -y python3 python3-pip

WORKDIR /app

# ✅ COPY only requirements first (cache friendly)
COPY requirements.txt .

# ✅ install python deps (cached if unchanged)
RUN pip3 install --no-cache-dir --break-system-packages -r requirements.txt

# ✅ THEN copy rest of app
COPY . .

RUN npm install

CMD ["sh", "-c", "python3 python/server.py & npm run dev"]