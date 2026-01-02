# Messaging Gateway API

NestJS backend microservice for messaging gateway with idempotency guarantees and webhook processing.

## 🏗️ Architecture

This microservice implements a **reliable messaging gateway** that handles inbound webhooks and outbound message sending with strong idempotency guarantees. The architecture is built on:

- **NestJS** for modular, scalable backend structure
- **PostgreSQL** for ACID-compliant data storage
- **Prisma ORM** for type-safe database access
- **Database-level unique constraints** for idempotency (not application-level checks)

### Key Design Decisions

**Idempotency Strategy:**
- Webhook events: Unique constraint on `(provider, eventId)` prevents duplicate processing
- Outbound messages: Unique constraint on `(channel, clientMessageId)` when provided
- All idempotency checks happen at **database level** using unique constraints, not application-level "check-then-insert" patterns
- This ensures **concurrency-safe** behavior - multiple simultaneous requests cannot create duplicates

**Transaction Management:**
- All write operations use Prisma transactions (`$transaction`) for atomicity
- Conversation creation, message insertion, and webhook processing happen atomically
- If any step fails, entire operation rolls back

**Why Prisma:**
- Type-safe database queries with autocomplete
- Built-in transaction support
- Migration management
- Excellent error handling for constraint violations

## 🚀 Quick Start

### Prerequisites

- Docker Desktop running
- Port 3000 available (or modify `docker-compose.yml`)

### Start All Services

From project root:

```bash
docker-compose up --build
```

This starts:
- **PostgreSQL** on port 5432
- **Mock Meta Provider** on port 4000
- **Messaging Gateway API** on port 3000

Wait for all containers to be healthy (check with `docker ps`).

### Verify API is Running

```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2025-12-31T03:00:00.000Z"
}
```

## 📡 API Endpoints

### 1. Send Message

**POST** `/messages/send`

Send an outbound message to a participant.

**Request:**
```bash
curl -X POST http://localhost:3000/messages/send \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "whatsapp",
    "participantId": "user-123",
    "content": "Hello, this is a test message",
    "clientMessageId": "msg-uuid-123"
  }'
```

**Response (201):**
```json
{
  "id": "uuid-...",
  "conversationId": "uuid-...",
  "channel": "whatsapp",
  "direction": "OUTBOUND",
  "text": "Hello, this is a test message",
  "status": "PENDING",
  "clientMessageId": "msg-uuid-123",
  "providerMessageId": null,
  "retryCount": 0,
  "lastError": null,
  "createdAt": "2025-12-31T03:00:00.000Z",
  "updatedAt": "2025-12-31T03:00:00.000Z"
}
```

**Notes:**
- Creates conversation if it doesn't exist
- `clientMessageId` is optional - if provided, enables idempotency
- Message status is `PENDING` (provider integration not implemented yet)

### 2. Process Webhook

**POST** `/webhooks/meta`

Receive inbound message webhook from provider.

**Request:**
```bash
curl -X POST http://localhost:3000/webhooks/meta \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "evt-123",
    "channel": "whatsapp",
    "from": "user-456",
    "text": "Hi, I received your message",
    "timestamp": "2025-12-31T03:00:00.000Z"
  }'
```

**Response (200):**
```json
{
  "webhookEvent": {
    "id": "uuid-...",
    "eventId": "evt-123",
    "provider": "mock-meta",
    "channel": "whatsapp",
    "from": "user-456",
    "text": "Hi, I received your message",
    "timestamp": "2025-12-31T03:00:00.000Z",
    "processedAt": "2025-12-31T03:00:00.000Z",
    "createdAt": "2025-12-31T03:00:00.000Z",
    "updatedAt": "2025-12-31T03:00:00.000Z"
  },
  "message": {
    "id": "uuid-...",
    "conversationId": "uuid-...",
    "channel": "whatsapp",
    "direction": "INBOUND",
    "text": "Hi, I received your message",
    "status": "RECEIVED",
    "createdAt": "2025-12-31T03:00:00.000Z",
    "updatedAt": "2025-12-31T03:00:00.000Z"
  },
  "duplicate": false
}
```

**Notes:**
- Creates conversation if it doesn't exist
- Increments `unreadCount` on conversation
- Stores webhook event for audit trail

### 3. Get Inbox

**GET** `/inbox/:channel/:participantId`

Retrieve conversation and messages for a participant.

**Request:**
```bash
curl http://localhost:3000/inbox/whatsapp/user-123
```

**Response (200):**
```json
{
  "conversation": {
    "id": "uuid-...",
    "channel": "whatsapp",
    "participantId": "user-123",
    "status": "open",
    "unreadCount": 2,
    "lastMessageAt": "2025-12-31T03:00:00.000Z",
    "lastReadAt": null,
    "createdAt": "2025-12-31T03:00:00.000Z",
    "updatedAt": "2025-12-31T03:00:00.000Z"
  },
  "messages": [
    {
      "id": "uuid-...",
      "conversationId": "uuid-...",
      "channel": "whatsapp",
      "direction": "OUTBOUND",
      "text": "Hello, this is a test message",
      "status": "PENDING",
      "createdAt": "2025-12-31T03:00:00.000Z"
    },
    {
      "id": "uuid-...",
      "conversationId": "uuid-...",
      "channel": "whatsapp",
      "direction": "INBOUND",
      "text": "Hi, I received your message",
      "status": "RECEIVED",
      "createdAt": "2025-12-31T03:05:00.000Z"
    }
  ]
}
```

**Notes:**
- Messages are sorted by `createdAt` ascending (oldest first)
- Returns 404 if conversation doesn't exist

## 🔒 Idempotency Testing

### Test 1: Duplicate Message Send

Send the same message twice with the same `clientMessageId`:

```bash
# First request
curl -X POST http://localhost:3000/messages/send \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "whatsapp",
    "participantId": "user-123",
    "content": "Duplicate test",
    "clientMessageId": "test-idempotency-123"
  }'

# Second request (same clientMessageId)
curl -X POST http://localhost:3000/messages/send \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "whatsapp",
    "participantId": "user-123",
    "content": "Duplicate test",
    "clientMessageId": "test-idempotency-123"
  }'
```

**Expected Behavior:**
- First request: Creates new message, returns 201
- Second request: Returns **same message** (same `id`), not a duplicate
- Database constraint `(channel, clientMessageId)` prevents duplicate insert
- Both requests return identical message object

### Test 2: Duplicate Webhook

Send the same webhook twice with the same `eventId`:

```bash
# First webhook
curl -X POST http://localhost:3000/webhooks/meta \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "evt-duplicate-test",
    "channel": "whatsapp",
    "from": "user-456",
    "text": "Duplicate webhook test"
  }'

# Second webhook (same eventId)
curl -X POST http://localhost:3000/webhooks/meta \
  -H "Content-Type: application/json" \
  -d '{
    "eventId": "evt-duplicate-test",
    "channel": "whatsapp",
    "from": "user-456",
    "text": "Duplicate webhook test"
  }'
```

**Expected Behavior:**
- First request: Creates webhook event and message, returns `"duplicate": false`
- Second request: Returns existing webhook event, `"message": null`, `"duplicate": true`
- Database constraint `(provider, eventId)` prevents duplicate webhook processing
- No duplicate message is created

## 🗄️ Database Schema

### Tables

1. **Conversation**
   - Unique: `(channel, participantId)` - one conversation per participant per channel
   - Tracks: `unreadCount`, `lastMessageAt`, `status`

2. **Message**
   - Unique: `(channel, clientMessageId)` when `clientMessageId` is provided
   - Foreign key: `conversationId` → `Conversation.id` (CASCADE delete)
   - Tracks: `direction` (INBOUND/OUTBOUND), `status`, `retryCount`

3. **WebhookEvent**
   - Unique: `(provider, eventId)` - prevents duplicate webhook processing
   - Audit trail for all incoming webhooks

See `prisma/schema.prisma` for full schema definition.

## 🛠️ Development

### Local Development (without Docker)

```bash
cd messaging-gateway/api
npm install
npx prisma generate

# Set DATABASE_URL in .env
export DATABASE_URL=postgresql://messaging_user:messaging_pass@localhost:5432/messaging_db

npm run start:dev
```

### Prisma Commands

```bash
npx prisma generate    # Generate Prisma Client
npx prisma migrate dev # Create and apply migrations
npx prisma studio      # Open Prisma Studio (database GUI)
```

## 📝 Project Structure

```
src/
├── main.ts                    # Application entry point
├── app.module.ts             # Root module
├── prisma/                   # Prisma service & module
│   ├── prisma.module.ts
│   └── prisma.service.ts
├── message/                  # Message module
│   ├── message.controller.ts
│   ├── message.service.ts
│   ├── message.module.ts
│   └── dto/
│       └── send-message.dto.ts
├── conversation/             # Conversation module
│   ├── conversation.controller.ts
│   ├── conversation.service.ts
│   └── conversation.module.ts
├── webhook/                  # Webhook module
│   ├── webhook.controller.ts
│   ├── webhook.service.ts
│   └── webhook.module.ts
└── health/                   # Health check module
    ├── health.controller.ts
    └── health.module.ts
```

## ✅ Why This Solution is Correct

1. **Database-Level Idempotency**: Unique constraints at database level, not application-level checks. This is **concurrency-safe** - multiple simultaneous requests cannot create duplicates.

2. **Transaction Safety**: All write operations use Prisma transactions. If any step fails, entire operation rolls back. No partial state.

3. **Proper Error Handling**: Prisma unique constraint violations (P2002) are caught and handled gracefully - duplicate requests return existing records, not errors.

4. **Clean Architecture**: Modular NestJS structure with clear separation of concerns (Controller → Service → Prisma).

5. **Production-Ready Patterns**: Uses industry-standard patterns (transactions, unique constraints, proper error handling) that scale to production workloads.

## 🐛 Troubleshooting

**Port 3000 already in use:**
- Stop other services using port 3000, or
- Modify `docker-compose.yml` to use a different port

**Database connection errors:**
- Ensure PostgreSQL container is healthy: `docker ps`
- Check `DATABASE_URL` environment variable

**Migration errors:**
- Database tables are created manually (see migration history)
- If needed, run: `docker exec messaging-postgres psql -U messaging_user -d messaging_db -f /path/to/migration.sql`
