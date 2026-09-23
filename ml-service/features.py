"""
features.py - Feature schemas and normalization for FairHire ML Service.
"""
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
import numpy as np

FEATURE_NAMES = [
    "skills_score",
    "project_score",
    "experience_score",
    "education_score",
    "certification_score",
    "achievement_score",
    "structure_score",
    "relevance_score",
]

# Baseline HackVerse weights for calibration
BASELINE_WEIGHTS = {
    "skills_score": 0.25,
    "project_score": 0.20,
    "experience_score": 0.15,
    "education_score": 0.10,
    "certification_score": 0.10,
    "achievement_score": 0.05,
    "structure_score": 0.10,
    "relevance_score": 0.05,
}

class CandidateFeatures(BaseModel):
    skills_score: float = Field(default=50.0, ge=0.0, le=100.0, description="Skill match against job requirements (0-100)")
    project_score: float = Field(default=50.0, ge=0.0, le=100.0, description="Technical project relevance and depth (0-100)")
    experience_score: float = Field(default=50.0, ge=0.0, le=100.0, description="Years and depth of experience (0-100)")
    education_score: float = Field(default=50.0, ge=0.0, le=100.0, description="Degree and educational relevance (0-100)")
    certification_score: float = Field(default=30.0, ge=0.0, le=100.0, description="Verifiable certifications (0-100)")
    achievement_score: float = Field(default=40.0, ge=0.0, le=100.0, description="Awards, hackathons, publications (0-100)")
    structure_score: float = Field(default=70.0, ge=0.0, le=100.0, description="ATS formatting and quantification (0-100)")
    relevance_score: float = Field(default=50.0, ge=0.0, le=100.0, description="Alignment with specific target role (0-100)")

    def to_numpy(self) -> np.ndarray:
        return np.array([
            self.skills_score,
            self.project_score,
            self.experience_score,
            self.education_score,
            self.certification_score,
            self.achievement_score,
            self.structure_score,
            self.relevance_score,
        ], dtype=np.float32).reshape(1, -1)

class PredictionResponse(BaseModel):
    score: int = Field(..., ge=0, le=100, description="Predicted FairHire merit score")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Model prediction confidence (0.0 - 1.0)")
    status: str = Field(default="Review", description="Assessment recommendation status")
    feature_importances: Dict[str, float] = Field(default_factory=dict, description="Relative contribution of each merit signal")
    model_type: str = Field(default="RandomForestRegressor (Prototype Demo)", description="Model architecture identifier")
    human_review_required: bool = Field(default=True, description="Human in the loop requirement flag")
    disclaimer: str = Field(
        default="AI-assisted assessment. Final hiring decision rests with human HR reviewer.",
        description="Fair hiring governance disclaimer"
    )
