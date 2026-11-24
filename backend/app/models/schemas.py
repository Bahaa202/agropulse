from datetime import datetime

from pydantic import BaseModel, field_validator


class PlotCreate(BaseModel):
    name: str
    geometry: dict

    @field_validator("geometry")
    @classmethod
    def must_be_polygon(cls, v):
        if v.get("type") != "Polygon" or not v.get("coordinates"):
            raise ValueError("geometry must be a GeoJSON Polygon")
        return v


class PlotOut(BaseModel):
    id: int
    name: str
    area_ha: float
    geometry: dict
    created_at: datetime
