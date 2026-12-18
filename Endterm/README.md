# LockerHub: Smart Storage Locker Booking System

LockerHub is a full-stack web application for renting storage lockers in airports, railway stations and shopping malls. Visitors compare lockers by place, size and price. Registered customers rent a locker by the hour and manage their rentals. Administrators manage locations, lockers and all rentals.

Web Application Development, Endterm project. It continues the Midterm project ([Storage Locker Management API](../Midterm/README.md)) and reuses its rental logic.

![Homepage](docs/screenshots/home.png)

## Quick start

You need only [Docker Desktop](https://www.docker.com/products/docker-desktop/). All images support Apple Silicon (ARM64).

```bash
cd Endterm
./scripts/init-env.sh           # once: creates .env with a random database password
docker compose up --build       # builds and starts the database, backend and frontend
```

Open **http://localhost:8080**. The database tables are created automatically. Then, in a second terminal:

```bash
# Sample locations and lockers (optional, can be repeated safely)
docker compose exec backend python -m scripts.seed

# Administrator account: asks for email, name and password
docker compose exec backend python -m scripts.create_admin
```

Customers register on the website. There are no ready-made accounts or passwords in this project.

| Address | What it is |
|---|---|
| http://localhost:8080 | Web application |
| http://localhost:8080/api/docs | Swagger UI |
| http://localhost:8080/api/openapi.json | OpenAPI schema |

## Features

| | Guest | Customer | Administrator |
|---|:---:|:---:|:---:|
| Browse locations and lockers; search, filter, sort, paginate | ✓ | ✓ | ✓ |
| See prices, availability and the estimated total | ✓ | ✓ | ✓ |
| Sign up and log in | ✓ | | |
| Rent a locker | | ✓ | |
| View, extend, complete and cancel rentals | | own | all |
| Edit profile, email and password | | ✓ | ✓ |
| Create, edit, deactivate and delete lockers and locations | | | ✓ |
| Dashboard with statistics | | | ✓ |

Main business rules:

- Price = hourly rate × booked hours. Only the server calculates it, with exact decimal numbers.
- A locker can have one active rental. Double booking is prevented even for simultaneous requests.
- Rentals last from 1 to 720 hours and expire automatically.
- An active rental can be extended but not shortened, at the hourly rate of the original booking.
- Customers can cancel free of charge during the first 15 minutes. Cancelled rentals stay in the history.
- Lockers with rental history and locations with lockers cannot be deleted.

## Technology stack

| Part | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, Lucide icons |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic 2, Alembic, Argon2 |
| Database | PostgreSQL 16 |
| Infrastructure | Docker Compose, Nginx |
| Tests | Pytest, Vitest, Testing Library, Playwright, Newman |

## Architecture

```mermaid
flowchart LR
    B[Browser] -->|"http://localhost:8080"| N
    subgraph Docker Compose
        N["frontend<br/>Nginx: React files + /api proxy"] -->|"/api/* → :8000/*"| A["backend<br/>FastAPI + Uvicorn"]
        A -->|SQLAlchemy| D[("db<br/>PostgreSQL 16")]
        D --- V[/"volume postgres_data"/]
    end
```

Nginx is the only published entry point. The frontend and the API therefore share one origin: cookies work without CORS, and neither the backend nor the database is open to the host.

A request passes through these layers:

`React page → service (src/services) → Nginx → router (HTTP, permissions) → crud.py (queries, business logic) → models.py → PostgreSQL`

## Database

```mermaid
erDiagram
    USERS ||--o{ RENTALS : makes
    USERS ||--o{ USER_SESSIONS : "is logged in with"
    LOCATIONS ||--o{ LOCKERS : contains
    LOCKERS ||--o{ RENTALS : "is rented in"

    USERS {
        int id PK
        string email UK
        string password_hash
        string full_name
        string role "CUSTOMER or ADMIN"
        timestamptz created_at
        timestamptz updated_at
    }
    USER_SESSIONS {
        int id PK
        int user_id FK
        string token_hash UK
        string csrf_token
        timestamptz created_at
        timestamptz expires_at
    }
    LOCATIONS {
        int id PK
        string name "unique within a city"
        string address
        string city
        text description
        timestamptz created_at
        timestamptz updated_at
    }
    LOCKERS {
        int id PK
        int location_id FK
        string number "unique within a location"
        string size "SMALL, MEDIUM or LARGE"
        numeric hourly_rate
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }
    RENTALS {
        int id PK
        int user_id FK
        int locker_id FK
        timestamptz start_time
        timestamptz end_time
        int duration_hours
        numeric hourly_rate "copied at booking time"
        numeric total_price
        string status "ACTIVE, COMPLETED, EXPIRED or CANCELLED"
        timestamptz ended_at
        string note
    }
```

Foreign keys of lockers and rentals use `ON DELETE RESTRICT`, so the database itself refuses to lose history. A partial unique index allows only one `ACTIVE` rental per locker.

## Configuration

`./scripts/init-env.sh` creates `.env` from [.env.example](.env.example). The file is ignored by Git.

| Variable | Default | Meaning |
|---|---|---|
| `POSTGRES_PASSWORD` | random | Database password, required. Letters and digits only |
| `POSTGRES_DB`, `POSTGRES_USER` | `lockerhub` | Database name and user |
| `APP_PORT` | `8080` | Port of the web application |
| `COOKIE_SECURE` | `false` | Set to `true` when the site runs over HTTPS |
| `SESSION_LIFETIME_HOURS` | `168` | How long users stay logged in |

## Common commands

```bash
docker compose up -d                 # start in the background
docker compose logs -f backend       # follow the logs
docker compose down                  # stop; the data is kept in the volume
docker compose down -v               # stop and DELETE all data
```

**Administrator without prompts**, for example in scripts. Set the three variables in your shell first, and do not write the password into a file:

```bash
docker compose exec -e ADMIN_EMAIL -e ADMIN_FULL_NAME -e ADMIN_PASSWORD backend python -m scripts.create_admin
```

**Sample data.** The seed command adds 7 locations and 63 lockers. They are fictional demonstration records: the places exist, but these storage services do not. It never changes existing records and never creates users or rentals.

## Database migrations

The backend container runs `alembic upgrade head` on every start, before the API. After changing `backend/app/models.py`, create a new migration (with the local setup described below):

```bash
alembic revision --autogenerate -m "describe the change" --rev-id 0002
alembic upgrade head
```

Useful checks: `docker compose exec backend alembic current` and `docker compose exec backend alembic check`.

## Local development without rebuilding images

You need Python 3.12 and Node.js 24.

```bash
# Terminal 1: a development database that is reachable only from this computer, and the backend
docker run -d --name lockerhub-dev-db -p 127.0.0.1:5433:5432 \
  -e POSTGRES_USER=lockerhub -e POSTGRES_DB=lockerhub -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
export DATABASE_URL=postgresql+psycopg2://lockerhub@localhost:5433/lockerhub
alembic upgrade head
uvicorn app.main:app --reload

# Terminal 2: the frontend with hot reload at http://localhost:5173
cd frontend
npm ci
npm run dev
```

Vite forwards `/api` to `localhost:8000`, like Nginx does. Midterm also uses port 8000, so stop it first.

## Tests

| What | Command |
|---|---|
| Backend: linter and tests on a real, disposable PostgreSQL | `docker compose -f compose.test.yaml run --rm --build tests` |
| Frontend: types, linter, unit tests, build (in `frontend/`) | `npm run typecheck && npm run lint && npm test && npm run build` |
| Postman collection and Playwright scenarios on a disposable copy of the whole application | `./scripts/run-integration-tests.sh` |

The integration script uses its own Compose project, port 8081 and random credentials. It does not touch your normal data. The first run downloads the Playwright image (about 2 GB).

After the backend tests, `docker compose -f compose.test.yaml down` removes the test database.

## API documentation and Postman

- [API_DOCUMENTATION.md](API_DOCUMENTATION.md): all 25 endpoints, schemas, rules and errors
- Swagger UI at http://localhost:8080/api/docs

To use the Postman collection:

1. Import both files from [postman/](postman/).
2. Select the environment **LockerHub local** and enter `admin_email` and `admin_password` of the administrator you created.
3. Click **Run collection**. The order matters: later requests use IDs saved by earlier ones.

The customer accounts in the collection get random emails and passwords in every run. Postman stores the session cookies by itself. Each full run leaves one deactivated locker, its location and two customers in the database.

## Screenshots

These are screenshots of the running application, taken by [screenshots.spec.ts](frontend/e2e/screenshots.spec.ts).

| | |
|---|---|
| **Locker catalog** ![Lockers](docs/screenshots/lockers.png) | **Locker details** ![Details](docs/screenshots/locker-details.png) |
| **My rentals** ![My rentals](docs/screenshots/my-rentals.png) | **Rental details** ![Rental](docs/screenshots/rental-details.png) |
| **Admin dashboard** ![Dashboard](docs/screenshots/admin-dashboard.png) | **Manage lockers** ![Admin lockers](docs/screenshots/admin-lockers.png) |
| **Locations** ![Locations](docs/screenshots/locations.png) | **Profile** ![Profile](docs/screenshots/profile.png) |

## Project structure

```
Endterm/
├── backend/
│   ├── app/
│   │   ├── main.py            # application, error handlers, /health
│   │   ├── config.py          # settings from environment variables
│   │   ├── database.py        # engine and sessions
│   │   ├── models.py          # SQLAlchemy tables
│   │   ├── schemas.py         # request and response models, validation
│   │   ├── crud.py            # queries and business logic
│   │   ├── security.py        # password hashing, tokens
│   │   ├── dependencies.py    # authentication, CSRF, permissions
│   │   └── routers/           # auth, locations, lockers, rentals, admin
│   ├── alembic/               # database migrations
│   ├── scripts/               # create_admin, seed
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── services/          # the only code that calls the API
│   │   ├── pages/             # one file per page
│   │   ├── components/        # reusable UI, ProtectedRoute
│   │   ├── layouts/           # header, footer, admin tabs
│   │   ├── hooks/             # useListParams (URL state), useFetch
│   │   ├── context/           # AuthContext, ToastContext
│   │   └── types/, utils/
│   ├── e2e/                   # Playwright scenarios
│   └── nginx.conf
├── postman/                   # collection and environment template
├── scripts/                   # init-env.sh, run-integration-tests.sh
├── docs/screenshots/
├── compose.yaml               # the application
├── compose.test.yaml          # backend tests
├── API_DOCUMENTATION.md
└── DEFENSE_GUIDE.md
```

## Troubleshooting

| Problem | Solution |
|---|---|
| `POSTGRES_PASSWORD ... is not set` | Run `./scripts/init-env.sh` |
| `port is already allocated` | Change `APP_PORT` in `.env` |
| `password authentication failed` in the backend log | The volume was created with another password. `docker compose down -v` resets the database and deletes its data |
| Login works, but the next page shows you as a guest | `COOKIE_SECURE=true` requires HTTPS. Use `false` on localhost |

## Known limitations

- There is no payment, email confirmation or password reset by email.
- Compose serves plain HTTP. A public installation needs HTTPS in front of it and `COOKIE_SECURE=true`.
- Location lists in filters and forms show the first 100 locations.
