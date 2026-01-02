# Migration Script for Windows PowerShell
# Prerequisites: Docker Desktop must be running

Write-Host "Starting PostgreSQL container..." -ForegroundColor Yellow
docker-compose -f ../../docker-compose.yml up -d postgres

Write-Host "Waiting for PostgreSQL to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 5

Write-Host "Running Prisma migration..." -ForegroundColor Yellow
$env:DATABASE_URL = "postgresql://messaging_user:messaging_pass@localhost:5432/messaging_db"
npx prisma migrate dev --name init

if ($LASTEXITCODE -eq 0) {
    Write-Host "`nMigration completed successfully!" -ForegroundColor Green
    Write-Host "Verifying tables..." -ForegroundColor Yellow
    npx prisma studio --browser none
} else {
    Write-Host "`nMigration failed. Please check the error above." -ForegroundColor Red
}


