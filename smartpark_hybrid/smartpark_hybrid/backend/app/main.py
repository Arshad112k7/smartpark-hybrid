from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from sqlalchemy.orm import Session
from sqlalchemy import func
from uuid import uuid4
import os

from .database import Base, engine, get_db
from . import models, schemas

Base.metadata.create_all(bind=engine)

app = FastAPI(title="SmartPark API", version="1.0.0",
              description="Parking availability, bookings, simulation and computer-vision integration API")

origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(
    CORSMiddleware, allow_origins=[o.strip() for o in origins],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
)

def log(db: Session, message: str, state: str, source: str = "system"):
    db.add(models.Activity(message=message, state=state, source=source))

def seed(db: Session):
    if db.query(models.Bay).count():
        return
    # Each floor mirrors the Figma admin overview: 4 available, 5 occupied, 3 reserved.
    for floor in ("P1", "P2", "P3"):
        statuses = ["available"] * 4 + ["occupied"] * 5 + ["reserved"] * 3
        for i, status in enumerate(statuses, start=1):
            db.add(models.Bay(bay_code=f"{floor}-{i:02d}", floor=floor, status=status))
    db.commit()
    db.add(models.Activity(message="SmartPark demo environment initialized", state="READY", source="system"))
    db.commit()

@app.on_event("startup")
def startup():
    db = next(get_db())
    try:
        seed(db)
    finally:
        db.close()

@app.get("/health")
def health():
    return {"status": "ok", "service": "SmartPark API"}

@app.get("/api/bays")
def get_bays(db: Session = Depends(get_db)):
    bays = db.query(models.Bay).order_by(models.Bay.floor, models.Bay.bay_code).all()
    return [{"bay_code": b.bay_code, "floor": b.floor, "status": b.status} for b in bays]

@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    counts = {s: db.query(models.Bay).filter(models.Bay.status == s).count()
              for s in ("available", "occupied", "reserved")}
    floors = []
    for floor in ("P1", "P2", "P3"):
        items = db.query(models.Bay).filter(models.Bay.floor == floor).all()
        c = {s: sum(1 for b in items if b.status == s) for s in ("available", "occupied", "reserved")}
        total = len(items)
        floors.append({"floor": floor, "total": total, **c,
                       "utilization": round((c["occupied"] + c["reserved"]) / total * 100) if total else 0})
    return {"total_slots": sum(counts.values()), **counts, "floors": floors}

@app.get("/api/bookings")
def get_bookings(db: Session = Depends(get_db)):
    rows = db.query(models.Booking).order_by(models.Booking.id.desc()).limit(100).all()
    result = []
    for b in rows:
        bay = db.query(models.Bay).filter(models.Bay.id == b.bay_id).first()
        result.append({"reference": b.reference, "bay_code": bay.bay_code if bay else "",
                       "customer_name": b.customer_name, "vehicle_number": b.vehicle_number,
                       "status": b.status, "created_at": b.created_at})
    return result

@app.post("/api/bookings")
def create_booking(payload: schemas.BookingCreate, db: Session = Depends(get_db)):
    bay = db.query(models.Bay).filter(models.Bay.bay_code == payload.bay_code).with_for_update().first()
    if not bay:
        raise HTTPException(404, "Parking bay not found")
    if bay.status != "available":
        raise HTTPException(409, "This parking bay is no longer available")
    bay.status = "reserved"
    reference = "SP-" + uuid4().hex[:8].upper()
    booking = models.Booking(reference=reference, bay_id=bay.id,
                             customer_name=payload.customer_name.strip(),
                             vehicle_number=payload.vehicle_number.strip().upper())
    db.add(booking)
    log(db, f"{payload.customer_name} reserved {bay.bay_code}", "BOOKED", "booking")
    db.commit()
    return {"reference": reference, "bay_code": bay.bay_code, "status": "confirmed"}

@app.post("/api/simulation/arrival")
def simulate_arrival(db: Session = Depends(get_db)):
    bay = db.query(models.Bay).filter(models.Bay.status == "available").order_by(models.Bay.bay_code).first()
    if not bay:
        raise HTTPException(409, "No available bay to simulate an arrival")
    bay.status = "occupied"
    log(db, f"Simulated vehicle arrival at {bay.bay_code}", "ARRIVED", "simulation")
    db.commit()
    return {"message": "Vehicle arrival simulated", "bay_code": bay.bay_code, "status": bay.status}

@app.post("/api/simulation/departure")
def simulate_departure(db: Session = Depends(get_db)):
    bay = db.query(models.Bay).filter(models.Bay.status == "occupied").order_by(models.Bay.bay_code).first()
    if not bay:
        raise HTTPException(409, "No occupied bay to simulate a departure")
    bay.status = "available"
    log(db, f"Simulated vehicle departure from {bay.bay_code}", "DEPARTED", "simulation")
    db.commit()
    return {"message": "Vehicle departure simulated", "bay_code": bay.bay_code, "status": bay.status}

@app.post("/api/vision/occupancy")
def vision_occupancy(payload: schemas.VisionOccupancy, db: Session = Depends(get_db)):
    bay = db.query(models.Bay).filter(models.Bay.bay_code == payload.bay_id).first()
    if not bay:
        raise HTTPException(404, "Parking bay not found")
    previous = bay.status
    bay.status = payload.status
    db.add(models.VisionEvent(bay_code=bay.bay_code, status=payload.status,
                              confidence=payload.confidence, source=payload.source))
    if previous != payload.status:
        log(db, f"Vision updated {bay.bay_code}: {previous} → {payload.status}",
            payload.status.upper(), payload.source)
    db.commit()
    return {"bay_code": bay.bay_code, "previous_status": previous,
            "status": bay.status, "confidence": payload.confidence}

@app.get("/api/activity")
def get_activity(db: Session = Depends(get_db)):
    rows = db.query(models.Activity).order_by(models.Activity.id.desc()).limit(50).all()
    return [{"id": a.id, "message": a.message, "state": a.state,
             "source": a.source, "created_at": a.created_at} for a in rows]


# Serve the React/Vite production build from the same Render web service.
# API routes above remain available; this catch-all mount is deliberately last.
frontend_dist = Path(__file__).resolve().parent / "static"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")
