"""
model.py - Explainable Random Forest model for FairHire AI.
Uses scikit-learn RandomForestRegressor calibrated on merit-based candidate features.
"""
import numpy as np
from typing import Dict, Any, Tuple
from sklearn.ensemble import RandomForestRegressor
from features import FEATURE_NAMES, BASELINE_WEIGHTS, CandidateFeatures, PredictionResponse

class FairHireMLModel:
    def __init__(self):
        self.feature_names = FEATURE_NAMES
        self.model = RandomForestRegressor(
            n_estimators=60,
            max_depth=6,
            min_samples_split=4,
            random_state=42,
        )
        self._train_calibrated_prototype()

    def _generate_synthetic_training_data(self, n_samples: int = 1200) -> Tuple[np.ndarray, np.ndarray]:
        """
        Generates calibrated merit-based recruitment training distributions.
        No demographic, protected, or identity features are included.
        """
        rng = np.random.RandomState(42)
        X = np.zeros((n_samples, len(self.feature_names)), dtype=np.float32)

        # Realistic distributions across merit dimensions
        X[:, 0] = rng.uniform(30.0, 98.0, n_samples)  # skills_score
        X[:, 1] = rng.uniform(20.0, 95.0, n_samples)  # project_score
        X[:, 2] = rng.uniform(25.0, 95.0, n_samples)  # experience_score
        X[:, 3] = rng.uniform(40.0, 100.0, n_samples) # education_score
        X[:, 4] = rng.uniform(10.0, 95.0, n_samples)  # certification_score
        X[:, 5] = rng.uniform(15.0, 90.0, n_samples)  # achievement_score
        X[:, 6] = rng.uniform(40.0, 98.0, n_samples)  # structure_score
        X[:, 7] = rng.uniform(30.0, 95.0, n_samples)  # relevance_score

        # Ground truth score computed with small realistic noise
        weights = np.array([BASELINE_WEIGHTS[f] for f in self.feature_names], dtype=np.float32)
        base_y = np.dot(X, weights)
        noise = rng.normal(0, 1.8, n_samples)
        y = np.clip(base_y + noise, 0.0, 100.0)

        return X, y

    def _train_calibrated_prototype(self):
        """Fit the prototype Random Forest regressor."""
        X, y = self._generate_synthetic_training_data()
        self.model.fit(X, y)

    def predict(self, features: CandidateFeatures) -> PredictionResponse:
        x_vec = features.to_numpy()
        
        # Individual tree predictions for confidence estimation
        tree_preds = np.array([tree.predict(x_vec)[0] for tree in self.model.estimators_])
        mean_pred = float(np.mean(tree_preds))
        std_pred = float(np.std(tree_preds))

        # High variance across trees -> lower confidence; low variance -> high confidence
        # Typical std is between 0.5 and 5.0
        confidence = float(np.clip(1.0 - (std_pred / 15.0), 0.70, 0.98))
        score = int(round(np.clip(mean_pred, 0.0, 100.0)))

        # Feature importances from the ensemble
        importances = self.model.feature_importances_
        feature_importances: Dict[str, float] = {
            name: round(float(imp), 3)
            for name, imp in zip(self.feature_names, importances)
        }

        # Human-in-the-loop recommendation status
        if score >= 78:
            status = "Strong Profile (Review Recommended)"
        elif score >= 60:
            status = "Qualified Profile (Review Recommended)"
        else:
            status = "Developing Profile (Review Required)"

        return PredictionResponse(
            score=score,
            confidence=round(confidence, 2),
            status=status,
            feature_importances=feature_importances,
            model_type="Random Forest Regressor (Prototype Demo)",
            human_review_required=True,
            disclaimer="AI-assisted assessment. Final hiring decision rests with human HR reviewer."
        )

# Singleton model instance
model_instance = FairHireMLModel()
