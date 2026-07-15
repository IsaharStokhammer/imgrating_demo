# 🧠 Neo4j Migration Demo Project

A full-stack sandbox demonstrating **automated Neo4j graph database migrations** with a live interactive graph visualization.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Database** | Neo4j (Graph DB) |
| **Migrations** | neo4j-migrations CLI (Cypher `.cypher` files) |
| **Backend** | Python · FastAPI · neo4j-driver |
| **Frontend** | React 19 · Vite · Vanilla CSS |

---

## 🗂️ Project Structure

```
neo4j-migration-demo-project/
│
├── backend/
│   ├── .env                        # Neo4j connection credentials (not committed)
│   ├── requirements.txt
│   └── src/
│       ├── main.py                 # FastAPI application
│       └── db/
│           └── migrations/         # Ordered Cypher migration scripts
│               ├── V001__nuclear_clean.cypher
│               ├── V002__init_schema.cypher
│               ├── V003__add_test_data.cypher
│               ├── V004__add_phone_required_constraint.cypher
│               ├── V005__add_rashi.cypher
│               ├── V006__add_books_type.cypher
│               ├── V007__add_stors_type.cypher
│               └── V008__add_costumer.cypher
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx                 # Main app with tab navigation
│   │   ├── GraphCanvas.jsx         # Force-directed interactive graph
│   │   ├── index.css               # Global styles & design system
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
│
├── .gitignore
├── neo4j-migrations.properties     # Migration runner config
└── README.md
```

---

## 🗄️ Database Schema (from Migrations)

### Node Types

| Label | Properties | Constraint |
|-------|-----------|------------|
| `User` | `name`, `email`, `phone` | `email` UNIQUE · `phone` NOT NULL |
| `Book` | `title`, `language` | — |
| `Store` | `location`, `owner` | — |
| `Costumer` | `name` | — |

### Relationships

| Relationship | From → To | Description |
|---|---|---|
| `FRIEND_OF` | User ↔ User | Social friendship |
| `TEACHER_OF` | User → User | Teaching relationship |
| `WROTE_COMMENTARY_ON` | User → Book | Academic commentary |
| `IS_COSRUMER_OF` | Costumer → Store | Customer of a store |

---

## 🚀 Getting Started

### Prerequisites
- Neo4j (local or cloud instance)
- Python 3.9+
- Node.js 18+
- [neo4j-migrations CLI](https://michael-simons.github.io/neo4j-migrations/)

---

### 1️⃣ Configure the Database

Create `backend/.env`:
```env
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password
```

---

### 2️⃣ Run Migrations

From the project root:
```bash
neo4j-migrations apply
```

This will apply all `V00X__*.cypher` files in order and seed the graph with nodes and relationships.

---

### 3️⃣ Start the Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

pip install -r requirements.txt
uvicorn src.main:app --reload
```

API will be available at: `http://127.0.0.1:8000`

---

### 4️⃣ Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

App will be available at: `http://localhost:5173`

---

## 🕸️ Graph Visualization

The **Graph View** tab renders all database nodes and relationships as an interactive force-directed graph:

- **Drag nodes** to rearrange the layout
- **Click a node** to open the inspector panel (shows all properties + connections)
- **Color-coded** by node type: 🟣 User · 🟠 Book · 🟢 Store
- **Labeled arrows** show relationship types with directional flow
- **Reset button** re-runs the physics simulation

---

## 📡 API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/status` | Neo4j connection health |
| `GET` | `/api/users` | List all User nodes + friends |
| `POST` | `/api/users` | Create a new User (tests constraints) |
| `PUT` | `/api/users/{email}` | Update a User |
| `DELETE` | `/api/users/{email}` | Delete a User |
| `GET` | `/api/graph` | All nodes + relationships (for graph view) |

---

## 📜 License

MIT
