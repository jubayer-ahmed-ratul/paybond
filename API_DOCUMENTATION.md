# PayBond API Documentation

**Base URL:** `http://localhost:5000/api/v1`

---

## 🔐 Authentication

All protected endpoints require a JWT token in the header:
```
Authorization: Bearer <token>
```

### Admin Credentials
```
Email:    admin@paybond.com
Password: admin123
```

To create/reset admin:
```bash
npm run seed:admin
```

---

## 📚 API Endpoints

### Public Endpoints

#### Health Check
```http
GET /health
```
Returns server health status and database connectivity.

#### Register
```http
POST /auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "password123"  // min 8 characters
}
```
Response:
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "cuid",
      "email": "john@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "USER",
      "createdAt": "2026-08-29T..."
    },
    "token": "eyJhbGc..."
  }
}
```

#### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

---

### User Endpoints 🔒

#### Get Current User
```http
GET /auth/me
Authorization: Bearer <token>
```
Returns user profile with wallet balance.

#### Search Users (NEW)
```http
GET /users/search?q=john
Authorization: Bearer <token>
```
Search users by name or email (for sending money, creating split bills).
Returns max 10 results, excludes yourself.

#### Get User Profile
```http
GET /users/:userId
Authorization: Bearer <token>
```
Only accessible by the user themselves.

#### Update Profile
```http
PATCH /users/:userId
Authorization: Bearer <token>
Content-Type: application/json

{
  "firstName": "Jane",    // optional
  "lastName": "Smith"     // optional
}
```

#### Delete Account
```http
DELETE /users/:userId
Authorization: Bearer <token>
```

---

### Wallet 🔒

#### Get My Wallet
```http
GET /wallet/me
Authorization: Bearer <token>
```
Returns wallet ID, balance (as string), currency, and owner info.

---

### Transactions 🔒

#### Get Transaction History
```http
GET /transactions?filter=ALL&page=1&pageSize=10
Authorization: Bearer <token>
```
Query params:
- `filter`: `ALL` (default), `SENT`, or `RECEIVED`
- `page`: integer >= 1 (default: 1)
- `pageSize`: 1-100 (default: 10)

#### Send Money
```http
POST /transactions/send
Authorization: Bearer <token>
Content-Type: application/json

{
  "receiverId": "cuid",
  "amount": 500,
  "description": "Payment description",  // optional
  "idempotencyKey": "uuid-v4"           // optional but recommended
}
```
⚠️ Blocked if account is frozen.
💡 Use a UUID for `idempotencyKey` to prevent duplicate charges on retry.

#### Create Money Request
```http
POST /transactions/requests
Authorization: Bearer <token>
Content-Type: application/json

{
  "requesteeId": "cuid",
  "amount": 200,
  "description": "Request reason"  // optional
}
```

#### Get Money Requests
```http
GET /transactions/requests
Authorization: Bearer <token>
```
Returns both sent and received requests.

#### Respond to Money Request
```http
PATCH /transactions/requests/:requestId
Authorization: Bearer <token>
Content-Type: application/json

{
  "action": "accept"  // or "reject"
}
```
Only the requestee can accept/reject. Accepting transfers money immediately.

#### Cancel Money Request
```http
DELETE /transactions/requests/:requestId
Authorization: Bearer <token>
```
Only the requester can cancel. Only works for PENDING requests.

---

### Split Bills 🔒

#### Get My Split Bills
```http
GET /split-bills
Authorization: Bearer <token>
```
Returns bills where you're creator or participant.

#### Create Split Bill
```http
POST /split-bills
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "Team Dinner",
  "totalAmount": 1200,
  "participantIds": ["userId1", "userId2"]  // don't include yourself
}
```
Creates one MoneyRequest per participant automatically.

#### Get Split Bill Detail
```http
GET /split-bills/:splitBillId
Authorization: Bearer <token>
```
Shows all participants and their payment status.

---

### Scheduled Transfers 🔒

#### Get My Scheduled Transfers
```http
GET /scheduled-transfers
Authorization: Bearer <token>
```
Returns transfers you scheduled, ordered by scheduled date.

#### Schedule a Transfer
```http
POST /scheduled-transfers
Authorization: Bearer <token>
Content-Type: application/json

{
  "receiverId": "cuid",
  "amount": 1000,
  "scheduledAt": "2026-09-15T10:00:00.000Z",  // ISO-8601, must be future
  "description": "Monthly rent"                // optional
}
```
Money is NOT transferred immediately. A background job executes it at the scheduled time.

#### Get Transfer Detail
```http
GET /scheduled-transfers/:scheduledTransferId
Authorization: Bearer <token>
```

#### Cancel Scheduled Transfer
```http
DELETE /scheduled-transfers/:scheduledTransferId
Authorization: Bearer <token>
```
Only works when status is `SCHEDULED`. Cannot cancel `PROCESSING` or `COMPLETED`.

---

### Freeze (Self-Service) 🔒

#### Get Freeze Status
```http
GET /freeze/status
Authorization: Bearer <token>
```

#### Freeze My Account
```http
POST /freeze/activate
Authorization: Bearer <token>
```
Blocks: send money, create request, accept request, split bills, schedule transfers.
Read operations remain accessible.

#### Unfreeze My Account
```http
POST /freeze/deactivate
Authorization: Bearer <token>
```

---

### Admin Endpoints 🛡️

**Requires `role: ADMIN` in JWT.**

#### Dashboard Stats
```http
GET /admin/stats
Authorization: Bearer <admin-token>
```
Returns:
- User counts (total, active, frozen)
- Transaction counts (total, completed, failed, total amount)
- Pending money requests
- Recent 10 transactions
- Recent 10 users

#### List All Users
```http
GET /admin/users?search=john&frozen=false&page=1&pageSize=20
Authorization: Bearer <admin-token>
```
Query params:
- `search`: filter by name or email
- `frozen`: `true` or `false`
- `page`, `pageSize`

#### Get User Detail
```http
GET /admin/users/:userId
Authorization: Bearer <admin-token>
```

#### Get User's Transaction History
```http
GET /admin/users/:userId/transactions?page=1&pageSize=20
Authorization: Bearer <admin-token>
```

#### List All Wallets
```http
GET /admin/wallets
Authorization: Bearer <admin-token>
```

#### List All Transactions
```http
GET /admin/transactions?search=&status=COMPLETED&page=1&pageSize=20
Authorization: Bearer <admin-token>
```
Query params:
- `search`: search by transaction ID or user name/email
- `status`: `PENDING`, `COMPLETED`, `FAILED`, `CANCELLED`

#### Get Transaction Detail
```http
GET /admin/transactions/:transactionId
Authorization: Bearer <admin-token>
```

#### Get Freeze Audit Logs
```http
GET /admin/audit-logs?page=1&pageSize=20
Authorization: Bearer <admin-token>
```

#### Freeze a User
```http
POST /admin/users/:userId/freeze
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "reason": "Suspicious activity"  // optional
}
```

#### Unfreeze a User
```http
POST /admin/users/:userId/unfreeze
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "reason": "Issue resolved"  // optional
}
```

#### Get User's Freeze Status
```http
GET /admin/users/:userId/freeze-status
Authorization: Bearer <admin-token>
```

#### Get User's Freeze Log
```http
GET /admin/users/:userId/freeze-log
Authorization: Bearer <admin-token>
```
Full audit trail of all freeze/unfreeze actions for a user.

---

## 📝 Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"  // optional
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "message": "Human-readable error message"
  }
}
```

HTTP Status Codes:
- `200` OK
- `201` Created
- `400` Bad Request (validation error)
- `401` Unauthorized (missing/invalid token)
- `403` Forbidden (frozen account or insufficient permissions)
- `404` Not Found
- `500` Internal Server Error

---

## 💡 Important Notes

### Money Amounts
- All amounts are returned as **strings** (e.g., `"500.00"`)
- This is because Prisma uses `Decimal` type for precision
- Never use JavaScript `float` — use `decimal.js` library
- Currency is always `BDT` (Bangladesh Taka)

### Idempotency
- Use `idempotencyKey` (UUID v4) when sending money
- If the same key is sent twice, returns the original transaction (no double-charge)

### Frozen Accounts
- Frozen users cannot:
  - Send money
  - Create money requests
  - Accept money requests
  - Create split bills
  - Schedule transfers
- They CAN still:
  - View transactions
  - View wallet
  - Reject/cancel requests
  - Unfreeze their account

### Pagination
Standard pagination format:
```json
{
  "data": { ... },
  "pagination": {
    "currentPage": 1,
    "pageSize": 10,
    "totalTransactions": 45,  // or totalUsers, etc.
    "totalPages": 5
  }
}
```

---

## 🚀 Quick Start

1. **Start the server:**
   ```bash
   npm run dev
   ```

2. **Create admin (first time):**
   ```bash
   npm run seed:admin
   ```

3. **Test with Postman:**
   - Import the base URL: `http://localhost:5000/api/v1`
   - Register a user via `POST /auth/register`
   - Copy the token from response
   - Add to all protected requests: `Authorization: Bearer <token>`

4. **Admin access:**
   - Login with `admin@paybond.com` / `admin123`
   - Access all `/admin/*` endpoints

---

## 🛠️ Database Commands

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Open Prisma Studio (GUI)
npm run db:studio

# Reset database (⚠️ deletes all data)
npm run db:reset

# Seed admin user
npm run seed:admin
```

---

## 🐛 Troubleshooting

**500 Error on transactions?**
- Make sure migrations are up-to-date: `npm run db:migrate`

**Token expired?**
- Default expiry is 7 days (`JWT_EXPIRES_IN` in `.env`)
- Login again to get a fresh token

**Cannot find user to send money?**
- Use `GET /users/search?q=<name or email>` to find user ID

**Frozen account?**
- Check status: `GET /freeze/status`
- Unfreeze: `POST /freeze/deactivate`
- Admin can also unfreeze: `POST /admin/users/:userId/unfreeze`
