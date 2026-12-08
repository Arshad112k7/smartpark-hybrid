from pydantic import BaseModel, Field
from typing import Literal, Optional

BayStatus = Literal["available", "occupied", "reserved"]

class BookingCreate(BaseModel):
    bay_code: str
    customer_name: str = Field(min_length=1, max_length=100)
    vehicle_number: str = Field(min_length=1, max_length=24)

class VisionOccupancy(BaseModel):
    bay_id: str
    status: BayStatus
    source: str = "vision"
    confidence: Optional[float] = Field(default=None, ge=0, le=1)

class BayOut(BaseModel):
    bay_code: str
    floor: str
    status: str
    class Config:
        from_attributes = True
