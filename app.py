import os
import pickle
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

# 1. Initialize FastAPI App
app = FastAPI(
    title="Student Placement Predictor API",
    description="Predicts student placement status based on CGPA, IQ, and Profile Score",
    version="1.0.0"
)

# Enable CORS for frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 2. WHERE THE MODEL IS LOADED
# Loads the trained machine learning model from 'model.pkl' when server starts
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.pkl")
model = None

if os.path.exists(MODEL_PATH):
    try:
        with open(MODEL_PATH, "rb") as f:
            model = pickle.load(f)
        print(f"Loaded model successfully from {MODEL_PATH}")
    except Exception as e:
        print(f"Error loading model: {e}")

# Input Data Schema
class StudentProfile(BaseModel):
    cgpa: float = Field(..., ge=0.0, le=10.0, description="CGPA (0.0 - 10.0)")
    iq: int = Field(..., ge=40, le=200, description="IQ Score (40 - 200)")
    profile_score: int = Field(..., ge=0, le=100, description="Profile Score (0 - 100)")

@app.get("/health")
def health_check():
    return {"status": "healthy", "model_loaded": model is not None}

# 3. HOW AND WHERE PREDICTION IS EXECUTED
@app.post("/api/predict")
def predict_placement(profile: StudentProfile):
    if model is None:
        raise HTTPException(status_code=500, detail="Machine learning model is not loaded.")
    
    try:
        # Step A: Format inputs into a pandas DataFrame matching feature names
        input_df = pd.DataFrame([{
            "cgpa": profile.cgpa,
            "iq": profile.iq,
            "profile_score": profile.profile_score
        }])
        
        # Step B: Call model.predict() -> Returns [1] or [0]
        prediction_array = model.predict(input_df)
        result = int(prediction_array[0])
        
        # Step C: Return direct prediction output (No confidence score)
        return {
            "prediction": result,
            "result": "Placed" if result == 1 else "Not Placed",
            "inputs": profile.model_dump()
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

# Serve Static Web Page Files
static_dir = os.path.join(os.path.dirname(__file__), "static")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir), name="static")

@app.get("/")
def read_root():
    index_file = os.path.join(static_dir, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"message": "Placement Predictor API is running."}
