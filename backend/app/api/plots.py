import json

from fastapi import APIRouter, Depends, HTTPException
from geoalchemy2 import Geography
from sqlalchemy import cast, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import Plot
from app.models.schemas import PlotCreate, PlotOut

router = APIRouter(prefix="/plots", tags=["plots"])

MAX_AREA_HA = 10000


def to_out(plot: Plot, geojson: str) -> PlotOut:
    return PlotOut(
        id=plot.id,
        name=plot.name,
        area_ha=round(plot.area_ha, 2),
        geometry=json.loads(geojson),
        created_at=plot.created_at,
    )


@router.post("", response_model=PlotOut, status_code=201)
def create_plot(body: PlotCreate, db: Session = Depends(get_db)):
    try:
        geom = func.ST_SetSRID(func.ST_GeomFromGeoJSON(json.dumps(body.geometry)), 4326)
        valid = db.scalar(select(func.ST_IsValid(geom)))
        area_ha = db.scalar(select(func.ST_Area(cast(geom, Geography)) / 10000))
    except Exception:
        db.rollback()
        raise HTTPException(422, "Invalid geometry")
    if not valid:
        raise HTTPException(422, "Polygon is not valid (self-intersection?)")
    if area_ha > MAX_AREA_HA:
        raise HTTPException(422, f"Area {area_ha:.0f} ha exceeds limit of {MAX_AREA_HA} ha")

    plot = Plot(name=body.name, geom=geom, area_ha=area_ha)
    db.add(plot)
    db.commit()
    db.refresh(plot)
    gj = db.scalar(select(func.ST_AsGeoJSON(Plot.geom)).where(Plot.id == plot.id))
    return to_out(plot, gj)


@router.get("", response_model=list[PlotOut])
def list_plots(db: Session = Depends(get_db)):
    rows = db.execute(
        select(Plot, func.ST_AsGeoJSON(Plot.geom)).order_by(Plot.id.desc())
    ).all()
    return [to_out(p, gj) for p, gj in rows]


@router.get("/{plot_id}", response_model=PlotOut)
def get_plot(plot_id: int, db: Session = Depends(get_db)):
    row = db.execute(
        select(Plot, func.ST_AsGeoJSON(Plot.geom)).where(Plot.id == plot_id)
    ).first()
    if not row:
        raise HTTPException(404, "Plot not found")
    return to_out(*row)


@router.delete("/{plot_id}", status_code=204)
def delete_plot(plot_id: int, db: Session = Depends(get_db)):
    plot = db.get(Plot, plot_id)
    if not plot:
        raise HTTPException(404, "Plot not found")
    db.delete(plot)
    db.commit()
