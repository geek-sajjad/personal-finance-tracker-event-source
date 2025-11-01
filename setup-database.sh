#!/bin/bash

# Database configuration
DB_HOST="localhost"
DB_PORT="5433"
DB_USER="postgres"
DB_PASSWORD="postgres"
DB_NAME="personal-finance-tracker-event-source"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "Checking PostgreSQL database: ${DB_NAME}..."

# Check if psql is installed
if ! command -v psql &> /dev/null; then
    echo -e "${RED}Error: psql is not installed. Please install PostgreSQL client tools.${NC}"
    exit 1
fi

# Export password to avoid interactive prompt
export PGPASSWORD="${DB_PASSWORD}"

# Check if database exists
DB_EXISTS=$(psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" 2>/dev/null)

if [ "$DB_EXISTS" = "1" ]; then
    echo -e "${GREEN}Database '${DB_NAME}' already exists.${NC}"
    exit 0
else
    echo -e "${YELLOW}Database '${DB_NAME}' does not exist. Creating...${NC}"
    
    # Create the database
    CREATE_RESULT=$(psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c "CREATE DATABASE \"${DB_NAME}\";" 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}Database '${DB_NAME}' created successfully!${NC}"
        exit 0
    else
        echo -e "${RED}Error creating database:${NC}"
        echo "$CREATE_RESULT"
        exit 1
    fi
fi

