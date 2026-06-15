from flask import Flask, render_template, request
import numpy as np
import joblib
import os

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "model/model_kemiskinan_kupang.pkl")

model = joblib.load(MODEL_PATH)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    try:
        tahun             = float(request.form["tahun"])
        garis_kemiskinan  = float(request.form["garis_kemiskinan"])
        jumlah_penduduk   = float(request.form["jumlah_penduduk"])
        lama_sekolah      = float(request.form["lama_sekolah"])
        tpt               = float(request.form["tpt"])

        # Feature order matches training: Tahun, Garis_Kemiskinan_Rp,
        # Jumlah_Penduduk, Lama_Sekolah_Tahun, TPT
        features = np.array([[tahun, garis_kemiskinan, jumlah_penduduk, lama_sekolah, tpt]])
        prediction = model.predict(features)[0]

        # Estimate confidence via tree variance for RandomForest/tree models
        confidence = 85.0  # default
        try:
            preds = np.array([tree.predict(features)[0] for tree in model.estimators_])
            std = preds.std()
            mean = abs(preds.mean())
            cv = std / mean if mean else 1
            confidence = round(max(50, min(99, (1 - cv) * 100)), 1)
        except AttributeError:
            pass  # not RF, use default

        input_data = {
            "tahun": int(tahun),
            "garis_kemiskinan_rp": garis_kemiskinan,
            "jumlah_penduduk": jumlah_penduduk,
            "lama_sekolah_tahun": lama_sekolah,
            "tpt": tpt,
        }

        return render_template(
            "result.html",
            prediction=round(prediction, 2),
            confidence=confidence,
            input_data=input_data,
        )

    except Exception as e:
        return render_template(
            "result.html",
            prediction=None,
            error=str(e),
            input_data={},
            confidence=0,
        )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
