# SmartCard AI — Google Colab & Data Science Research Laboratory

> **Boundary Rule:** This folder holds **offline experimentation, model evaluation, and dataset validation** ONLY. Experimental code and temporary Colab sessions **never** directly alter production monetary calculations or serve live user traffic. Validated models/rules must pass human review (`financial_data_review_queue`) and automated test gates before promotion.

---

## Folder Structure

- `notebooks/` — 11 modular Colab-compatible Jupyter notebooks (`.ipynb` nbformat v4.5)
- `datasets/` — Strictly **anonymized** public-catalog & synthetic benchmark CSVs (`0` PII, `0` masked PAN/phone/email)
- `experiments/` — JSON evaluation outputs & chart exports
- `scripts/generate_research_lab.py` — Reproducible builder & validator for datasets and notebooks
- `requirements-colab.txt` — Reproducible Python dependencies

## Running in Google Colab

1. Open [colab.research.google.com](https://colab.research.google.com) signed in as `akshithindla1560@gmail.com`.
2. Mount Google Drive:
   ```python
   from google.colab import drive
   drive.mount('/content/drive')
   # Workspace path:
   # /content/drive/MyDrive/SmartCard_AI_Cloud/04_AI_And_Data_Science/Notebooks/
   ```
3. Run cells top-to-bottom. All datasets load via relative paths (`../datasets/...`) or mounted Google Drive paths with safe fallbacks.
4. Export validated evaluation metrics to `experiments/` and review before committing updates to catalog rules.

## Privacy & Ethics Policy

- **Zero PII Training:** Never upload user transaction exports containing names, emails, phones, UPI handles, or card digits into Colab or shared Drive folders.
- **Deterministic Authority:** Statistical scores assist human reviewers and NLP intent routing; Python `Decimal` rules in `backend/app/services/recommendation/engine.py` remain authoritative for INR totals.
