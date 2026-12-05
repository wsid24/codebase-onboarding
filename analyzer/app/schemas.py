"""Shapes of the analyzer's HTTP requests. Pydantic checks every request against them,
and FastAPI shows them on the /docs page."""
from typing import Literal

from pydantic import BaseModel, Field


class FileEntry(BaseModel):
    path: str = Field(description="Path inside the repository, with forward slashes", examples=["src/app.py"])
    language: Literal["python", "javascript"]
    isTest: bool = Field(False, description="True for test files (shown separately in the dashboard)")


class Weights(BaseModel):
    """The four weights of the risk score (report Eq. 5.2). They are scaled to add up to 1."""

    complexity: float = Field(0.25, ge=0)
    fan_in: float = Field(0.25, ge=0)
    fan_out: float = Field(0.25, ge=0)
    betweenness: float = Field(0.25, ge=0)


class AnalyzeOptions(BaseModel):
    complexity_mode: Literal["max", "sum"] = Field(
        "max", description="File complexity used for risk: its most complex function (max) or the total (sum)"
    )
    weights: Weights = Field(default_factory=Weights)


class AnalyzeRequest(BaseModel):
    repo_path: str = Field(description="Absolute path of the downloaded repository on this computer")
    files: list[FileEntry] = Field(description="The code files to analyse (chosen by the Node.js backend)", max_length=5000)
    options: AnalyzeOptions = Field(default_factory=AnalyzeOptions)
