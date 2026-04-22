from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import io
import uvicorn
from pathlib import Path

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/analyze")
async def analyze_data(file: UploadFile = File(...)):
    try:
        suffix = Path(file.filename or "").suffix.lower()
        contents = await file.read()

        if not contents:
            raise HTTPException(status_code=400, detail="The uploaded file is empty.")

        if suffix in {".csv", ".txt"}:
            try:
                df = pd.read_csv(io.BytesIO(contents))
            except UnicodeDecodeError:
                df = pd.read_csv(io.BytesIO(contents), encoding="latin1")
        elif suffix == ".xlsx":
            df = pd.read_excel(io.BytesIO(contents), engine="openpyxl")
        elif suffix == ".pdf":
            raise HTTPException(
                status_code=400,
                detail="PDF analysis is not supported yet. Please upload CSV, TXT, or XLSX.",
            )
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported file type. Please upload CSV, TXT, or XLSX.",
            )

        if df.empty:
            raise HTTPException(status_code=400, detail="The uploaded file has no rows.")

        summary = df.describe().fillna(0).to_dict()
        missing = df.isnull().sum().to_dict()

        analysis = {
            "rows": len(df),
            "columns": list(df.columns),
            "summary": summary,
            "missing_values": missing,
            "preview": df.head(10).fillna("").to_dict(orient="records")
        }

        print(f"✅ Successfully analyzed: {file.filename}")
        return {"status": "success", "data": analysis}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Python Error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
