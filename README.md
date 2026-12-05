# The Civic Lantern

**Illuminating dark money flows in American politics.**

The Civic Lantern is a campaign finance transparency platform that ingests data from the [Federal Election Commission (FEC) API](https://api.open.fec.gov/developers/) and serves it to a public dashboard through a private REST API. It tracks both inside spending (official candidate disbursements) and outside spending (independent expenditures from Super PACs and dark money groups), making it easy to see who is funding — or targeting — a candidate.

![The Civic Lantern dashboard, showing 2024 direct campaign spending vs. independent expenditures alongside a zoomable pack chart of spending by race](docs/screenshot.jpg)

---

## Why This Exists

Campaign finance data is public, but the FEC's raw data is enormous, inconsistently structured, and hard to query. The Civic Lantern pipelines that data into a structured PostgreSQL database and surfaces it through the dashboard, backed by queryable endpoints. The goal is to make influence patterns visible — which candidates depend heavily on outside money, which face the most opposition spending, and how election cycles compare.

---

## Architecture

```
civic-lantern/
├── backend/        # FastAPI + PostgreSQL data pipeline and private REST API
└── frontend/       # Next.js UI — election spending dashboard
```

For setup, schema, and implementation details for each half, see:

- [`backend/README.md`](backend/README.md) — API, database schema, ingestion pipeline
- [`frontend/README.md`](frontend/README.md) — dashboard structure, data flow, dev commands

### Backend Stack

| Layer           | Technology             |
| --------------- | ---------------------- |
| API framework   | FastAPI                |
| Database        | PostgreSQL 17          |
| ORM             | SQLAlchemy 2.1 (async) |
| Validation      | Pydantic v2            |
| Migrations      | Alembic                |
| HTTP client     | httpx (async)          |
| Rate limiting   | aiolimiter             |
| Retry logic     | tenacity               |
| Package manager | Poetry                 |

### Frontend Stack

| Layer           | Technology              |
| --------------- | ----------------------- |
| Framework       | Next.js 16 (App Router) |
| Language        | TypeScript 5            |
| UI library      | React 19                |
| Styling         | Tailwind CSS 4          |
| Build tool      | Next.js Turbo           |
| Package manager | npm                     |

---

## Key Features

### Election Spending Dashboard

The frontend surfaces campaign finance data as a readable, newspaper-style UI. For a given election cycle it displays:

- **Campaign Spending** — total official candidate disbursements (inside money), with plain-language context explaining donation limits and candidate accountability
- **Independent Expenditures** — total outside spending from Super PACs and dark money groups (support + oppose combined), with context on the absence of contribution caps

Below the spending totals, the source note links to FEC data and OpenFEC and shows a “Data as of” date for the displayed cycle when one is available. The note also explains that filings can be amended or reported late and that the dashboard is for informational purposes only.

Use the election-cycle dropdown to switch years. The current dashboard stays visible while an ink-style loading bar covers the dropdown, then updates when the next cycle is ready. On an initial visit or a full page reload, the masthead and a loading bar appear while data loads. See the [frontend guide](frontend/README.md#how-data-flows-in) for data-fetching, section retries, and unavailable-cycle handling.

### Resilient Data Ingestion Pipeline

- Fetches paginated data from the FEC API with a rate limiter respecting the 900 req/hr cap
- Validates every record through Pydantic schemas at ingestion boundaries — malformed records are logged and skipped without halting the pipeline
- Idempotent batch upserts (`INSERT ... ON CONFLICT DO UPDATE`) mean the pipeline is safe to re-run at any time
- On batch failure, falls back to row-by-row inserts to isolate the bad record rather than dropping the whole batch

### Analytics via Materialized Views

A PostgreSQL materialized view (`mv_election_spending_summary`) pre-computes election-level metrics:

- **Influence ratio** — outside spending (support + oppose) relative to the candidate's own disbursements
- **Vulnerability factor** — opposition spending relative to the candidate's disbursements

These are refreshed `CONCURRENTLY` so reads are never blocked during an update.

### Automatic Timestamps via PostgreSQL Triggers

All models use a `TimestampMixin` backed by a server-side PostgreSQL trigger. `created_at` is set at insert time and excluded from upsert updates; `updated_at` is managed entirely by the database, eliminating application clock skew.

---

## API Overview

Base path: `/api/v1`. All endpoints are read-only (`GET`) and private: they
require `Authorization: Bearer <key>`, which only the dashboard's Next.js
server holds (see [`backend/README.md`](backend/README.md#api-authentication)).

| Method | Endpoint                               | Description                                                                           |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------- |
| `GET`  | `/candidates`                          | List candidates — filterable by state, office, election cycle; sortable and paginated |
| `GET`  | `/candidates/{candidate_id}`           | Full detail for a single candidate                                                    |
| `GET`  | `/candidates/{candidate_id}/spending`  | Spending history across cycles for one candidate                                      |
| `GET`  | `/candidate-spending`                  | All candidate spending totals for a cycle, sortable and paginated                     |
| `GET`  | `/election-spending`                   | All election-level spending summaries                                                 |
| `GET`  | `/election-spending/{cycle}`           | Spending summary for a specific (even-year) election cycle                            |
| `GET`  | `/election-spending/{cycle}/freshness` | [Cycle ingestion freshness](backend/README.md#api)                                    |

Interactive docs (`/docs`, Swagger UI) are off by default and available locally only with `EXPOSE_DOCS=true` (see [API authentication](backend/README.md#api-authentication)). Full request/response details are in [`backend/README.md`](backend/README.md#api).

---

## Local Setup

### Prerequisites

- Python 3.11+
- Node.js 20+
- [Poetry](https://python-poetry.org/)
- Docker (for PostgreSQL)
- An [FEC API key](https://api.data.gov/signup/) (free)

Clone the repo, then set up each half independently — full steps (env vars, migrations, running the ingestion pipeline, running tests) are in their READMEs:

```bash
git clone https://github.com/your-username/civic-lantern.git
cd civic-lantern
```

- **Backend:** see [`backend/README.md`](backend/README.md#local-setup) — runs at `http://localhost:8000` (set `EXPOSE_DOCS=true` for the interactive API explorer at `/docs`; see [API authentication](backend/README.md#api-authentication))
- **Frontend:** see [`frontend/README.md`](frontend/README.md#local-setup) — runs at `http://localhost:3000`, and needs `API_URL` pointed at the backend above and `BACKEND_API_KEY` set

---

## Testing

Each half has its own test suite — see [`backend/README.md`](backend/README.md#testing) (pytest: unit + integration) and [`frontend/README.md`](frontend/README.md#testing) (Vitest + Playwright). CI runs both, plus lint and dependency audits, via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

---

## Data Model

The core tables (see [`backend/README.md`](backend/README.md#database) for full schema):

| Table                            | Description                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `candidates`                     | Candidate records keyed on FEC `candidate_id`                                                             |
| `committees`                     | PAC and committee registrations                                                                           |
| `inside_totals_by_candidate`     | Candidates' own fundraising (receipts/disbursements) per cycle                                            |
| `schedule_e_totals_by_candidate` | Independent-expenditure totals per candidate/cycle, split support vs. oppose                              |
| `mv_candidate_spending_summary`  | Materialized view — per-candidate, per-cycle inside vs. outside totals and influence/vulnerability ratios |
| `mv_election_spending_summary`   | Materialized view — election-level analytics, rolled up from the view above                               |

---

## Project Status

The backend data pipeline and REST API are functional. The frontend is live with an election spending dashboard. Current development is focused on expanding ingestion coverage, adding deeper analytical endpoints, and building out additional frontend views.

---

## License

This project is open source. See [LICENSE](LICENSE) for details.
