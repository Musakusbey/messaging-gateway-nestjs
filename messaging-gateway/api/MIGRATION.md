# Migration Guide

## Prerequisites

1. **Start Docker Desktop**
2. **Start PostgreSQL service:**
   ```bash
   # From project root
   docker-compose up -d postgres
   ```

3. **Wait for PostgreSQL to be ready** (healthcheck should pass)

## Run Migration

From `messaging-gateway/api` directory:

### Option 1: Using .env file

Create `.env` file in `messaging-gateway/api/`:
```
DATABASE_URL=postgresql://messaging_user:messaging_pass@localhost:5432/messaging_db
PORT=3000
```

Then run:
```bash
npx prisma migrate dev --name init
```

### Option 2: Using environment variable (PowerShell)

```powershell
$env:DATABASE_URL="postgresql://messaging_user:messaging_pass@localhost:5432/messaging_db"
npx prisma migrate dev --name init
```

### Option 3: Using environment variable (CMD)

```cmd
set DATABASE_URL=postgresql://messaging_user:messaging_pass@localhost:5432/messaging_db
npx prisma migrate dev --name init
```

## Verify Tables

After migration, verify tables are created:

```bash
# Using Prisma Studio
npx prisma studio

# Or using psql
docker exec -it messaging-postgres psql -U messaging_user -d messaging_db
\dt
```

Expected tables:
- `Conversation`
- `Message`
- `WebhookEvent`
- `_prisma_migrations`


