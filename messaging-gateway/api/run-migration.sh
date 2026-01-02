#!/bin/bash
# Migration Script for Linux/Mac
# Prerequisites: Docker must be running

echo "Starting PostgreSQL container..."
docker-compose -f ../../docker-compose.yml up -d postgres

echo "Waiting for PostgreSQL to be ready..."
sleep 5

echo "Running Prisma migration..."
export DATABASE_URL="postgresql://messaging_user:messaging_pass@localhost:5432/messaging_db"
npx prisma migrate dev --name init

if [ $? -eq 0 ]; then
    echo ""
    echo "Migration completed successfully!"
    echo "Verifying tables..."
    npx prisma studio --browser none
else
    echo ""
    echo "Migration failed. Please check the error above."
fi


