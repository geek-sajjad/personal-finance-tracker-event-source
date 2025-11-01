# Personal Finance Tracker with Event Sourcing & CQRS

A modern personal finance management application built with **NestJS**, implementing **Event Sourcing** and **CQRS** (Command Query Responsibility Segregation) patterns. This project demonstrates advanced architectural patterns for building scalable, maintainable, and auditable financial applications.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [Project Structure](#project-structure)
- [Key Concepts](#key-concepts)
- [Documentation](#documentation)

## 🎯 Overview

This application is a learning project that showcases how to implement **Event Sourcing** and **CQRS** patterns in a real-world scenario. Instead of storing only the current state of financial accounts, the system stores all events (transactions, deposits, withdrawals) that have occurred, allowing for:

- **Complete audit trail**: Every change is recorded and immutable
- **Time travel**: Reconstruct account state at any point in time
- **Scalability**: Separate read and write models can scale independently (see [Command Side Scaling Guide](./COMMAND_SIDE_SCALING_GUIDE.md) for advanced scaling strategies)
- **Flexibility**: Create new read models from existing events without modifying the event store

## ✨ Features

### Account Management

- Create accounts with optional initial balance
- Deposit money to accounts
- Withdraw money from accounts
- Transfer money between accounts
- View account balance and transaction history

### Category Management

- Create and manage expense/income categories
- Update category information

### Budget Tracking

- Set budgets for categories
- Update budget limits
- Track spending against budgets

### Architecture Benefits

- **Event Store**: All domain events are persisted in chronological order
- **Read Models**: Optimized views for fast queries (account balances, transaction history, etc.)
- **Event Bus**: Redis-based pub/sub for asynchronous event processing
- **Aggregate Roots**: Domain-driven design with business logic encapsulation

## 🏗️ Architecture

### Event Sourcing + CQRS Pattern

```
┌─────────────────────────────────────────────────────────┐
│                    Command Side (Write)                  │
│  ┌──────────────┐      ┌──────────────┐                │
│  │  Controller  │ ──→  │  Command     │                │
│  │              │      │  Handler     │                │
│  └──────────────┘      └──────┬───────┘                │
│                                │                         │
│                                ↓                         │
│                        ┌──────────────┐                 │
│                        │  Aggregate   │                 │
│                        │  Root        │                 │
│                        └──────┬───────┘                 │
│                                │                         │
│                                ↓                         │
│                        ┌──────────────┐                 │
│                        │ Domain Event │                 │
│                        └──────┬───────┘                 │
│                                │                         │
│                    ┌───────────┴───────────┐           │
│                    ↓                       ↓            │
│          ┌──────────────┐       ┌──────────────┐       │
│          │ Event Store  │       │  Event Bus   │       │
│          │  (PostgreSQL)│       │   (Redis)    │       │
│          └──────────────┘       └──────┬───────┘       │
│                                        │                │
└────────────────────────────────────────┼────────────────┘
                                         │
                                         ↓
┌─────────────────────────────────────────────────────────┐
│                    Query Side (Read)                    │
│                                         ┌──────────────┐│
│                                         │ Read Model   ││
│                                         │   Handler    ││
│                                         └──────┬───────┘│
│                                                │        │
│                                         ┌──────┴───────┐│
│                                         │  Read Models ││
│                                         │  (PostgreSQL)││
│                                         └──────┬───────┘│
│                                                │        │
│                                         ┌──────┴───────┐│
│                                         │ Query Service││
│                                         └──────┬───────┘│
│                                                │        │
│                                         ┌──────┴───────┐│
│                                         │  Controller  ││
│                                         └──────────────┘│
└─────────────────────────────────────────────────────────┘
```

## 🛠️ Tech Stack

- **Framework**: [NestJS](https://nestjs.com/) (v11.0.1)
- **Language**: TypeScript
- **Database**: PostgreSQL (via TypeORM)
- **Event Bus**: Redis (via ioredis)
- **Validation**: class-validator, class-transformer
- **API Documentation**: Swagger/OpenAPI
- **Package Manager**: pnpm

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **pnpm** (v8 or higher) - [Install pnpm](https://pnpm.io/installation)
- **PostgreSQL** (v12 or higher)
- **Redis** (v6 or higher)

## 🚀 Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd personal-finance-tracker-event-source
   ```

2. **Install dependencies**

   ```bash
   pnpm install
   ```

3. **Set up the database**

   ```bash
   # Using the provided script
   chmod +x setup-database.sh
   ./setup-database.sh

   # Or manually create the database
   createdb personal-finance-tracker-event-source
   ```

4. **Start Redis**

   ```bash
   # Using Docker
   docker run -d -p 6379:6379 redis:latest

   # Or using your system's package manager
   # Ubuntu/Debian: sudo apt-get install redis-server && redis-server
   # macOS: brew install redis && redis-server
   ```

## ⚙️ Configuration

Create a `.env` file in the root directory (optional - defaults are provided):

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5433
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_DATABASE=personal-finance-tracker-event-source

# Redis Configuration (if different from defaults)
REDIS_HOST=localhost
REDIS_PORT=6379

# Application Configuration
PORT=3000
NODE_ENV=development
```

**Note**: The application will use default values if environment variables are not set.

## 🏃 Running the Application

### Development Mode

```bash
pnpm run start:dev
```

The application will be available at `http://localhost:3000`

### Production Mode

```bash
# Build the project
pnpm run build

# Start the application
pnpm run start:prod
```

### Debug Mode

```bash
pnpm run start:debug
```

## 📚 API Documentation

Once the application is running, access the interactive Swagger documentation at:

**http://localhost:3000/api**

The API is organized into the following endpoints:

- **Accounts - Commands**: Write operations (create account, deposit, withdraw, transfer)
- **Accounts - Queries**: Read operations (get balance, transaction history)
- **Categories**: Category management endpoints
- **Budgets**: Budget tracking endpoints

### Example API Calls

#### Create an Account

```bash
POST http://localhost:3000/accounts/commands/create
Content-Type: application/json

{
  "accountName": "Savings Account",
  "initialBalance": 1000
}
```

#### Deposit Money

```bash
POST http://localhost:3000/accounts/commands/deposit
Content-Type: application/json

{
  "accountId": "account-uuid",
  "amount": 500,
  "description": "Salary deposit"
}
```

#### Get Account Balance

```bash
GET http://localhost:3000/accounts/queries/balance/{accountId}
```

A Postman collection is included in the repository (`Personal-Finance-Tracker.postman_collection.json`) with all available endpoints.

## 📁 Project Structure

```
src/
├── account/                  # Account domain
│   ├── commands/             # Write operations
│   │   ├── account.command.controller.ts
│   │   ├── account.command-handler.ts
│   │   └── *.command.ts      # Command DTOs
│   ├── queries/              # Read operations
│   │   ├── account.query.controller.ts
│   │   └── account.query.service.ts
│   ├── domain/               # Domain layer
│   │   ├── account.aggregate.ts
│   │   └── events/           # Domain events
│   └── read-models/          # Read model handlers
│       └── account-read-model.handler.ts
├── category/                 # Category domain (similar structure)
├── budget/                   # Budget domain (similar structure)
└── common/                   # Shared infrastructure
    ├── aggregates/
    │   └── aggregate-root.ts
    ├── domain/
    │   └── domain-event.interface.ts
    ├── event-bus/
    │   └── event-bus.service.ts
    └── event-store/
        └── event-store.service.ts
```

## 🔑 Key Concepts

### Event Sourcing

Instead of storing only the current state, we store all events that have occurred:

- `AccountCreated` - when an account is created
- `MoneyDeposited` - when money is deposited
- `MoneyWithdrawn` - when money is withdrawn
- `TransferInitiated` / `TransferCompleted` - for transfers

The current state is reconstructed by replaying all events.

### CQRS (Command Query Responsibility Segregation)

- **Command Side**: Handles writes, uses aggregates, publishes events. For scaling strategies to handle high throughput, see the [Command Side Scaling Guide](./COMMAND_SIDE_SCALING_GUIDE.md)
- **Query Side**: Optimized read models for fast queries

### Aggregate Root

Encapsulates business logic and ensures invariants:

- Validates operations (e.g., sufficient funds for withdrawal)
- Generates domain events
- Manages internal state

### Event Bus

Redis-based pub/sub system that:

- Publishes events after they're stored
- Allows read model handlers to subscribe and update views
- Enables eventual consistency between command and query sides

## 📖 Documentation

For detailed information about the implementation, see:

- **[EVENT_SOURCING_AND_CQRS_GUIDE.md](./EVENT_SOURCING_AND_CQRS_GUIDE.md)** - Comprehensive guide on Event Sourcing and CQRS patterns, including architecture overview, implementation details, and step-by-step examples
- **[COMMAND_SIDE_SCALING_GUIDE.md](./COMMAND_SIDE_SCALING_GUIDE.md)** - Complete guide on scaling the command side for high event throughput, covering strategies like aggregate snapshots, caching, async patterns, and horizontal scaling techniques for handling millions of events per day

## 🧪 Testing

```bash
# Unit tests
pnpm run test

# E2E tests
pnpm run test:e2e

# Test coverage
pnpm run test:cov

# Watch mode
pnpm run test:watch
```

## 📝 Scripts

```bash
# Development
pnpm run start:dev      # Start in watch mode
pnpm run start:debug    # Start in debug mode

# Production
pnpm run build          # Build for production
pnpm run start:prod     # Start production server

# Code Quality
pnpm run lint           # Run ESLint
pnpm run format         # Format code with Prettier

# Testing
pnpm run test           # Run unit tests
pnpm run test:e2e        # Run E2E tests
pnpm run test:cov        # Run tests with coverage
```

## 🤝 Contributing

This is a learning project, but contributions and suggestions are welcome! Feel free to:

- Open issues for bugs or feature requests
- Submit pull requests with improvements
- Share feedback and suggestions

## 📄 License

This project is private and unlicensed.

## 🙏 Acknowledgments

- Built with [NestJS](https://nestjs.com/)
- Inspired by Domain-Driven Design and Event Sourcing patterns
- Uses [TypeORM](https://typeorm.io/) for database operations

---

**Note**: This project is designed for learning and demonstration purposes. For production use, consider additional security measures, error handling, and scalability optimizations.
