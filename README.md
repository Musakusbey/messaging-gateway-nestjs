# Messaging Gateway Microservice - Take-Home Case

NestJS backend microservice implementing a reliable messaging gateway with idempotency guarantees.

## 🚀 Quick Start

```bash
# Start all services (PostgreSQL + Mock Provider + API)
docker-compose up --build

# Verify API is running
curl http://localhost:3000/health
```

**That's it!** The API is ready to use.

## 📚 Documentation

Full API documentation, test examples, and architecture details: **[messaging-gateway/api/README.md](./messaging-gateway/api/README.md)**

## 🎯 Key Features

- ✅ **Idempotency**: Database-level unique constraints prevent duplicate processing
- ✅ **Transaction Safety**: All writes are atomic using Prisma transactions
- ✅ **Concurrency-Safe**: Multiple simultaneous requests cannot create duplicates
- ✅ **Webhook Processing**: Handles inbound messages with duplicate detection
- ✅ **Message Sending**: Outbound messages with optional idempotency keys

## 📡 API Endpoints

- `POST /messages/send` - Send outbound message
- `POST /webhooks/meta` - Process inbound webhook
- `GET /inbox/:channel/:participantId` - Get conversation and messages
- `GET /health` - Health check

## 🧪 Test Idempotency

```bash
# Test duplicate message send
curl -X POST http://localhost:3000/messages/send \
  -H "Content-Type: application/json" \
  -d '{"channel":"whatsapp","participantId":"user-123","content":"Test","clientMessageId":"test-123"}'

# Run same request again - should return same message (not duplicate)
curl -X POST http://localhost:3000/messages/send \
  -H "Content-Type: application/json" \
  -d '{"channel":"whatsapp","participantId":"user-123","content":"Test","clientMessageId":"test-123"}'
```

See [messaging-gateway/api/README.md](./messaging-gateway/api/README.md) for complete test scenarios.

## 🏗️ Architecture

- **NestJS** + **PostgreSQL** + **Prisma ORM**
- Database-level idempotency (unique constraints)
- Transaction-based atomic operations
- Modular, production-ready code structure

## 📖 Full Documentation

See [messaging-gateway/api/README.md](./messaging-gateway/api/README.md) for:
- Complete API documentation
- Idempotency test scenarios
- Architecture explanation
- Database schema details
- Development guide


