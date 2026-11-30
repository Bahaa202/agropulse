import pytest
from pydantic import ValidationError

from app.models.schemas import AnalysisCreate


def test_snapshot_limited_to_one_year():
    with pytest.raises(ValidationError):
        AnalysisCreate(start="2024-01-01", end="2026-01-01")


def test_timeseries_allows_longer_range():
    a = AnalysisCreate(start="2024-01-01", end="2026-01-01", kind="timeseries")
    assert a.kind == "timeseries"


def test_timeseries_has_a_limit_too():
    with pytest.raises(ValidationError):
        AnalysisCreate(start="2020-01-01", end="2026-01-01", kind="timeseries")
