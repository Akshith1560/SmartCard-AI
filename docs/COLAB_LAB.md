# SmartCard AI — Google Colab & Data Science Research Laboratory

> **Location:** [`research/`](../research/) · **Google Drive Mirror:** `SmartCard_AI_Cloud/04_AI_And_Data_Science/`

---

## 1. 11 Organized Research Notebooks

| # | Notebook | Objective |
|---|---|---|
| 01 | `01_spending_category_classification.ipynb` | TF-IDF + LogisticRegression classifier for Indian MCC merchant strings |
| 02 | `02_reward_optimization_experiments.ipynb` | Exact `Decimal` cap vs instant discount vs convenience-fee GST simulation |
| 03 | `03_recommendation_algorithm_evaluation.ipynb` | NDCG@3 and strictly monotonic `net_benefit` ranking verification |
| 04 | `04_financial_document_extraction.ipynb` | Structured Bank T&C / MITC PDF clause extraction |
| 05 | `05_natural_language_processing.ipynb` | INR shorthand (`₹25k`, `Rs 1,500`) & merchant query normalization |
| 06 | `06_merchant_classification.ipynb` | Aggregator uncertainty detection vs direct merchant MCC mapping |
| 07 | `07_anomaly_detection.ipynb` | `IsolationForest` screening for >40% inflated promos & fee traps |
| 08 | `08_predictive_analytics_research.ipynb` | Annual fee waiver spend break-even modeling |
| 09 | `09_model_benchmarking.ipynb` | Cost/latency/grounding comparison across Mock vs Flash vs Frontier models |
| 10 | `10_dataset_validation.ipynb` | Schema invariants & zero-PII regex verification sweep |
| 11 | `11_visualization_and_reporting.ipynb` | Export reproducible Matplotlib figures & JSON summaries into `experiments/` |

## 2. Production Isolation & Promotion Gate

1. Temporary Colab runtimes **never** serve production requests or connect to production databases.
2. Only anonymized public-catalog CSVs (`indian_cards_catalog.csv`, `mcc_merchant_samples.csv`, `synthetic_spend_scenarios.csv`) belong in Drive/Colab.
3. Rules/thresholds refined in notebooks must enter [`financial_data_review_queue`](../backend/app/models/ai_ecosystem.py) and pass Admin review + `pytest` before affecting recommendations.
