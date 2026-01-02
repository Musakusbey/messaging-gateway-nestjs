# Database Schema Design

## Overview

Three core tables designed for idempotency and concurrency safety.

## Tables

### 1. `Conversation`

Represents a conversation between the system and a participant on a specific channel.

**Key Fields:**
- `channel` + `participantId`: Composite unique constraint ensures one conversation per participant per channel
- `status`: `open` | `closed`
- `unreadCount`: Tracks unread messages
- `lastMessageAt`, `lastReadAt`: Timestamps for sorting and read tracking

**Unique Constraint:**
- `@@unique([channel, participantId])` - Prevents duplicate conversations

**Indexes:**
- `[channel, participantId]` - Fast lookup for find-or-create operations
- `[status]` - Filter conversations by status
- `[lastMessageAt]` - Sort conversations by recency

---

### 2. `Message`

Stores all messages (inbound and outbound) with retry support.

**Key Fields:**
- `direction`: `INBOUND` | `OUTBOUND`
- `status`: `PENDING` | `SENT` | `FAILED`
- `clientMessageId`: Optional idempotency key for outbound messages
- `channel`: Denormalized from conversation (required for idempotency constraint)
- `retryCount`, `lastError`: Retry mechanism support

**Unique Constraint:**
- `@@unique([channel, clientMessageId])` - Enforces idempotency for outbound messages
  - **PostgreSQL behavior**: NULL values are ignored in unique constraints
  - Allows multiple messages without `clientMessageId`
  - When `clientMessageId` is provided, prevents duplicates

**Indexes:**
- `[conversationId]` - Fast message lookup by conversation
- `[status]` - Filter messages by status (for retry worker)
- `[createdAt]` - Sort messages chronologically
- `[channel, clientMessageId]` - Fast idempotency checks

**Cascade Delete:**
- Messages are deleted when conversation is deleted

---

### 3. `WebhookEvent`

Stores all incoming webhook events for idempotency and audit trail.

**Key Fields:**
- `eventId`: Provider's unique event identifier
- `provider`: Provider name (default: "mock-meta")
- `from`: Participant ID (maps to `participantId` in conversations)
- `processedAt`: Timestamp when event was processed (NULL = not processed)

**Unique Constraint:**
- `@@unique([provider, eventId])` - Prevents duplicate webhook processing
  - Same `eventId` from same provider can only be stored once
  - Database-level protection against duplicate webhook deliveries

**Indexes:**
- `[provider, eventId]` - Fast duplicate detection
- `[processedAt]` - Filter unprocessed events
- `[createdAt]` - Audit trail sorting

---

## Idempotency Strategy

### Webhook Idempotency
- **Constraint**: `(provider, eventId)` unique
- **Behavior**: Duplicate webhook with same `eventId` will fail at database level
- **Handling**: Catch unique constraint violation, return existing record

### Outbound Message Idempotency
- **Constraint**: `(channel, clientMessageId)` unique (when `clientMessageId` is provided)
- **Behavior**: Duplicate send with same `clientMessageId` will fail at database level
- **Handling**: Catch unique constraint violation, return existing message

---

## Concurrency Safety

### Database-Level Guarantees
- **Unique constraints** prevent duplicate inserts at database level
- **Foreign key constraints** ensure referential integrity
- **Indexes** optimize concurrent queries

### Application-Level (Future Implementation)
- Use `SELECT ... FOR UPDATE SKIP LOCKED` for retry worker
- Transaction isolation for atomic operations
- Optimistic locking via `updatedAt` timestamps

---

## Notes

1. **Denormalization**: `Message.channel` is denormalized from `Conversation.channel` to enable unique constraint on `(channel, clientMessageId)`. This avoids complex joins in idempotency checks.

2. **NULL Handling**: PostgreSQL ignores NULL values in unique constraints. This allows:
   - Multiple messages without `clientMessageId` (no idempotency protection)
   - Unique enforcement when `clientMessageId` is provided

3. **Cascade Deletes**: Messages are automatically deleted when conversation is deleted, maintaining referential integrity.


