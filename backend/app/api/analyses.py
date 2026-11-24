from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import Analysis, Plot
from app.models.schemas import AnalysisCreate, AnalysisOut

router = APIRouter(tags=["analyses"])

DATA_DIR = Path("/data/analyses")


@router.post("/plots/{plot_id}/analyses", response_model=AnalysisOut, status_code=202)
def create_analysis(plot_id: int, body: AnalysisCreate, db: Session = Depends(get_db)):
    if not db.get(Plot, plot_id):
        raise HTTPException(404, "Plot not found")
    analysis = Analysis(
        plot_id=plot_id,
        status="pending",
        params={
            "start": body.start.isoformat(),
            "end": body.end.isoformat(),
            "max_cloud": body.max_cloud,
        },
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    return analysis


@router.get("/plots/{plot_id}/analyses", response_model=list[AnalysisOut])
def list_analyses(plot_id: int, db: Session = Depends(get_db)):
    q = select(Analysis).where(Analysis.plot_id == plot_id).order_by(Analysis.id.desc())
    return db.scalars(q).all()


@router.get("/analyses/{analysis_id}", response_model=AnalysisOut)
def get_analysis(analysis_id: int, db: Session = Depends(get_db)):
    analysis = db.get(Analysis, analysis_id)
    if not analysis:
        raise HTTPException(404, "Analysis not found")
    return analysis


@router.get("/analyses/{analysis_id}/image")
def get_image(analysis_id: int):
    path = DATA_DIR / str(analysis_id) / "indices.png"
    if not path.exists():
        raise HTTPException(404, "Image not ready")
    return FileResponse(path, media_type="image/png")
