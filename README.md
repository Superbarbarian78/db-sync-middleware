# Multi-Platform Database Sync Middleware

An Express + TypeScript middleware service that monitors local SQLite inventory changes and pushes updates to third-party APIs via signed webhooks.

## Architecture

```
Client → POST /api/inventory → Express API → Prisma → SQLite
                                                  │
                                            SyncService (debounced)
                                                  │
                                          WebhookService
                                          ├─ HMAC SHA256 signing
                                          ├─ Retry (3 attempts, exponential backoff)
                                          └─ SyncLog audit trail
                                                  │
                                          GET /api/logs ← Dashboard
```

## Tech Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express
- **Database**: SQLite via Prisma ORM
- **HTTP Client**: Axios
- **Testing**: Jest + ts-jest + supertest + axios-mock-adapter

## Project Structure

```
db-sync-middleware/
├── prisma/
│   └── schema.prisma          # Database models (Inventory, SyncLog)
├── src/
│   ├── index.ts               # Server entry point
│   ├── app.ts                 # Express app setup
│   ├── routes/
│   │   ├── index.ts           # Route aggregator
│   │   ├── inventory.routes.ts  # POST /api/inventory
│   │   └── log.routes.ts      # GET /api/logs
│   ├── services/
│   │   ├── inventory.service.ts  # CRUD operations
│   │   ├── sync.service.ts     # Change detection & debounce
│   │   └── webhook.service.ts  # HMAC signing, retry logic
│   ├── middleware/
│   │   ├── validateInventory.ts # Request validation
│   │   └── errorHandler.ts     # Centralized error handling
│   ├── utils/
│   │   └── signer.ts           # HMAC SHA256 utility
│   └── models/
│       └── prisma.ts           # Prisma client singleton
├── tests/
│   ├── unit/
│   │   ├── webhook.service.test.ts
│   │   └── sync.service.test.ts
│   └── integration/
│       └── inventory.api.test.ts
└── package.json
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation

```bash
git clone <repo-url>
cd db-sync-middleware

# Install dependencies
npm install

# Generate Prisma client and create SQLite database
npm run setup
```

### Configuration

Copy `.env` and update the values:

```env
DATABASE_URL="file:./dev.db"
WEBHOOK_SECRET="your-hmac-secret-key"
WEBHOOK_URL="https://webhook.site/your-endpoint"
PORT=3000
```

### Running

```bash
# Development mode (with ts-node)
npm run dev

# Build and run
npm run build
npm start
```

The server starts at `http://localhost:3000`.

## API Endpoints

### POST /api/inventory

Update or create an inventory record.

```json
// Request
{
  "sku": "PROD-001",
  "product_name": "Widget Alpha",
  "quantity": 50
}

// Response 201
{
  "success": true,
  "data": {
    "id": 1,
    "sku": "PROD-001",
    "product_name": "Widget Alpha",
    "quantity": 50,
    "updatedAt": "2026-06-09T12:00:00.000Z"
  }
}
```

### GET /api/logs

View sync history with pagination.

```
GET /api/logs?page=1&limit=20&status=FAILED
```

### GET /health

Health check endpoint.

## Webhook Behavior

When inventory is updated via `POST /api/inventory`, the SyncService:

1. **Debounces** rapid updates (300ms coalescing window per SKU)
2. **Builds a payload** with event type, product data, and timestamp
3. **Signs the payload** using HMAC SHA256 (`X-Webhook-Signature` header)
4. **Sends** an HTTP POST to the configured `WEBHOOK_URL`
5. **Retries on failure** up to 3 attempts with delays of 2s, 4s, and 8s
6. **Logs every attempt** to the `sync_logs` table with status and error details

## Testing

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests only
npm run test:integration
```

## License

ISC
