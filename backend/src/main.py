import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from neo4j import GraphDatabase
from pydantic import BaseModel, EmailStr
from typing import Optional
from dotenv import load_dotenv

# מוצא את התיקייה של הפרויקט (backend/) ומחבר אליה את קובץ ה-.env
backend_dir = Path(__file__).resolve().parent.parent
env_path = backend_dir / '.env'

# override=True מבטיח שהערכים מהקובץ יקבלו עדיפות עליונה ב-100% וידרסו זבל מהטרמינל
load_dotenv(dotenv_path=env_path, override=True)

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "password")


driver = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global driver
    print("Starting up FastAPI application...")
    try:
        driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
        driver.verify_connectivity()
        print(f"Successfully connected to Neo4j database at {NEO4J_URI}")
    except Exception as e:
        print(f"WARNING: Could not connect to Neo4j database on startup: {e}")
    yield
    if driver:
        driver.close()
        print("Neo4j driver connection closed.")

# הגדרת האפליקציה (חייב להופיע לפני ה-Route-ים!)
app = FastAPI(
    title="Neo4j Migration Demo API",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# הגדרת מודלים
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None

# --- אנדפוינטים קיימים ---

@app.get("/api/status")
def get_status():
    global driver
    if not driver:
        return {"status": "disconnected", "error": "Driver not initialized"}
    try:
        driver.verify_connectivity()
        return {"status": "connected", "uri": NEO4J_URI, "user": NEO4J_USER}
    except Exception as e:
        return {"status": "disconnected", "error": str(e)}

@app.get("/api/users")
def get_users():
    global driver
    if not driver:
        raise HTTPException(status_code=503, detail="Neo4j driver is not initialized.")
    query = """
    MATCH (u:User)
    OPTIONAL MATCH (u)-[:FRIEND_OF]-(f:User)
    RETURN u.name AS name, u.email AS email, u.phone AS phone, collect(DISTINCT f.name) AS friends
    ORDER BY u.name
    """
    try:
        with driver.session() as session:
            result = session.run(query)
            users = []
            for record in result:
                users.append({
                    "name": record["name"],
                    "email": record["email"],
                    "phone": record.get("phone"),
                    "friends": record["friends"]
                })
            return users
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- אנדפוינטים חדשים (CRUD) ---

@app.post("/api/users", status_code=201)  # תוקן ל-201
def create_user(user: UserCreate):
    global driver
    query = """
    CREATE (u:User {name: $name, email: $email, phone: $phone})
    RETURN u.name AS name, u.email AS email, u.phone AS phone
    """
    try:
        with driver.session() as session:
            result = session.run(query, name=user.name, email=user.email, phone=user.phone)
            record = result.single()
            if record:
                return dict(record)
            raise HTTPException(status_code=400, detail="Failed to create user.")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Database constraint violation: {str(e)}")

@app.put("/api/users/{email}")
def update_user(email: str, user_data: UserUpdate):
    global driver
    set_statements = []
    params = {"email": email}
    if user_data.name is not None:
        set_statements.append("u.name = $name")
        params["name"] = user_data.name
    if user_data.phone is not None:
        set_statements.append("u.phone = $phone")
        params["phone"] = user_data.phone
    if not set_statements:
        raise HTTPException(status_code=400, detail="No fields provided for update.")
    query = f"""
    MATCH (u:User {{email: $email}})
    SET {', '.join(set_statements)}
    RETURN u.name AS name, u.email AS email, u.phone AS phone
    """
    try:
        with driver.session() as session:
            result = session.run(query, **params)
            record = result.single()
            if record:
                return dict(record)
            raise HTTPException(status_code=404, detail="User not found.")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Database constraint violation on update: {str(e)}")

@app.delete("/api/users/{email}")
def delete_user(email: str):
    global driver
    query = """
    MATCH (u:User {email: $email})
    DETACH DELETE u
    RETURN count(u) as deleted_count
    """
    try:
        with driver.session() as session:
            result = session.run(query, email=email)
            record = result.single()
            if record and record["deleted_count"] > 0:
                return {"message": f"User {email} deleted successfully."}
            raise HTTPException(status_code=404, detail="User not found.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete user: {str(e)}")

@app.get("/api/graph")
def get_graph():
    global driver
    if not driver:
        raise HTTPException(status_code=503, detail="Neo4j driver is not initialized.")
    # Query all nodes
    nodes_query = """
    MATCH (n)
    WHERE NOT n:__Neo4jMigration
    RETURN elementId(n) AS id, labels(n) AS labels, properties(n) AS props
    """
    # Query all relationships
    rels_query = """
    MATCH (a)-[r]->(b)
    WHERE NOT a:__Neo4jMigration AND NOT b:__Neo4jMigration
    RETURN elementId(r) AS id, elementId(a) AS source, elementId(b) AS target, type(r) AS type
    """
    try:
        with driver.session() as session:
            nodes_result = session.run(nodes_query)
            nodes = []
            for record in nodes_result:
                nodes.append({
                    "id": record["id"],
                    "labels": record["labels"],
                    "props": dict(record["props"])
                })
            rels_result = session.run(rels_query)
            relationships = []
            for record in rels_result:
                relationships.append({
                    "id": record["id"],
                    "source": record["source"],
                    "target": record["target"],
                    "type": record["type"]
                })
            return {"nodes": nodes, "relationships": relationships}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
        