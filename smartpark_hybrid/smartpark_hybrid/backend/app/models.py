from sqlalchemy import Column, Integer, String, DateTime, Float, ForeignKey
from sqlalchemy.sql import func
from .database import Base

class Bay(Base):
    __tablename__ = "bays"
    id = Column(Integer, primary_key=True, index=True)
    bay_code = Column(String(16), unique=True, nullable=False, index=True)
    floor = Column(String(8), nullable=False, index=True)
    status = Column(String(16), nullable=False, default="available", index=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Booking(Base):
    __tablename__ = "bookings"
    id = Column(Integer, primary_key=True, index=True)
    reference = Column(String(24), unique=True, nullable=False, index=True)
    bay_id = Column(Integer, ForeignKey("bays.id"), nullable=False)
    customer_name = Column(String(100), nullable=False)
    vehicle_number = Column(String(24), nullable=False)
    status = Column(String(16), nullable=False, default="confirmed")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Activity(Base):
    __tablename__ = "activities"
    id = Column(Integer, primary_key=True, index=True)
    message = Column(String(240), nullable=False)
    state = Column(String(24), nullable=False)
    source = Column(String(24), nullable=False, default="system")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class VisionEvent(Base):
    __tablename__ = "vision_events"
    id = Column(Integer, primary_key=True, index=True)
    bay_code = Column(String(16), nullable=False)
    status = Column(String(16), nullable=False)
    confidence = Column(Float, nullable=True)
    source = Column(String(24), nullable=False, default="vision")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
