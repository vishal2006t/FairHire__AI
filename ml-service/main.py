"""
main.py - FairHire AI Lightweight ML Service.
FastAPI application serving explainable Random Forest candidate assessments.
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from features import CandidateFeatures, PredictionResponse, FEATURE_NAMES, BASELINE_WEIGHTS
from model import model_instance

app = FastAPI(
    title="FairHire AI - ML Scoring Service",
    description="Explainable, bias-aware candidate merit assessment microservice for HackVerse 2.0.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {
        "service": "FairHire ML Assessment Service",
        "model": "Random Forest Regressor (Prototype Demo)",
        "status": "online",
        "documentation": "/docs",
        "disclaimer": "AI-assisted screening assistance. Human review required. AI does not make hiring decisions."
    }

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": True,
        "features_count": len(FEATURE_NAMES),
        "version": "1.0.0"
    }

@app.get("/features")
def list_features():
    return {
        "features": FEATURE_NAMES,
        "baseline_weights": BASELINE_WEIGHTS,
        "description": "Numerical merit-only candidate evaluation features (0-100 scale)."
    }

@app.post("/predict", response_model=PredictionResponse)
def predict_score(features: CandidateFeatures):
    try:
        result = model_instance.predict(features)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ML prediction failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
