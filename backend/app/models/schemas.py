from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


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


class AnalysisCreate(BaseModel):
    start: date
    end: date
    max_cloud: float = Field(default=20, ge=0, le=100)

    @model_validator(mode="after")
    def check_range(self):
        if self.end <= self.start:
            raise ValueError("end must be after start")
        if (self.end - self.start).days > 365:
            raise ValueError("date range must be 365 days or less")
        return self


class AnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    plot_id: int
    status: str
    params: dict
    report: dict | None
    created_at: datetime
