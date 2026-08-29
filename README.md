# 💸 PayBond

A modern, feature-rich digital wallet and money transfer platform built with Node.js, Express, and Prisma. PayBond enables secure peer-to-peer payments, bill splitting, scheduled transfers, and comprehensive account management.

## ✨ Features

### Core Functionality
- 🔐 **Secure Authentication** - JWT-based authentication with role-based access control (USER/ADMIN)
- 💰 **Digital Wallet** - Personal wallet with BDT currency support and precise decimal handling
- 💸 **Money Transfers** - Instant peer-to-peer money transfers with idempotency support
- 📝 **Money Requests** - Request money from other users with accept/reject workflow
- 🧾 **Split Bills** - Create and manage split bills with automatic payment tracking
- ⏰ **Scheduled Transfers** - Schedule future transfers with automated execution
- ❄️ **Account Freeze** - Self-service and admin account freezing for security
- 🔍 **User Search** - Search users by name or email for easy recipient discovery
- 📊 **Transaction History** - Comprehensive transaction tracking with filtering and pagination

### Admin Dashboard
- 📈 **Platform Statistics** - User counts, transaction volumes, and analytics
- 👥 **User Management** - View, search, and manage all users
- 💳 **Wallet Overview** - Monitor all wallets across the platform
- 🔄 **Transaction Monitoring** - Track and search all platform transactions
- 🔐 **Freeze Management** - Freeze/unfreeze user accounts with audit logging

### Security & Reliability
- 🔒 **Encrypted passwords** with bcrypt
- 🛡️ **Request validation** with Zod schemas
- 🔁 **Idempotency keys** to prevent duplicate transactions
- 📝 **Comprehensive audit logging** for freeze actions
- 🚫 **Frozen account protection** - blocks financial operations while preserving read access
- 🔍 **Input validation** and error handling at all layers

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL database (or Prisma Postgres)
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd PayBond
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   NODE_ENV=development
   PORT=5000
   
   # Get your Prisma Postgres URL from https://console.prisma.io
   DATABASE_URL="postgres://USER:PASSWORD@pooled.db.prisma.io:5432/postgres?sslmode=require"
   
   JWT_SECRET="your-strong-random-secret"
   JWT_EXPIRES_IN="7d"
   ```

4. **Run database migrations**
   ```bash
   npm run db:migrate
   ```

5. **Seed admin user**
   ```bash
   npm run seed:admin
   ```
   
   Default admin credentials:
   - Email: `admin@paybond.com`
   - Password: `admin123`

6. **Start the development server**
   ```bash
   npm run dev
   ```

The API will be available at `http://localhost:5000/api/v1`

## 📚 API Documentation

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for complete API reference including:
- All endpoints with request/response examples
- Authentication flow
- Error handling
- Pagination format
- Admin operations

### Quick API Examples

**Register a new user:**
```bash
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "password": "password123"
  }'
```

**Send money:**
```bash
curl -X POST http://localhost:5000/api/v1/transactions/send \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "receiverId": "user_id_here",
    "amount": 500,
    "description": "Payment for lunch"
  }'
```

**Create a split bill:**
```bash
curl -X POST http://localhost:5000/api/v1/split-bills \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "title": "Team Dinner",
    "totalAmount": 1200,
    "participantIds": ["userId1", "userId2"]
  }'
```

## 🏗️ Project Structure

```
PayBond/
├── src/
│   ├── app.ts                      # Express app configuration
│   ├── server.ts                   # Server entry point
│   ├── config/
│   │   └── env.ts                  # Environment variable validation
│   ├── middlewares/
│   │   ├── authenticate.ts         # JWT authentication
│   │   ├── authorize.ts            # Role-based authorization
│   │   ├── requireOwner.ts         # Resource ownership check
│   │   ├── requireUnfrozen.ts      # Frozen account blocker
│   │   ├── validate.ts             # Zod schema validation
│   │   ├── errorHandler.ts         # Global error handler
│   │   └── notFound.ts             # 404 handler
│   ├── modules/
│   │   ├── auth/                   # Authentication & registration
│   │   ├── user/                   # User profile management
│   │   ├── wallet/                 # Wallet operations
│   │   ├── transaction/            # Money transfers & requests
│   │   ├── split-bill/             # Bill splitting
│   │   ├── scheduled-transfer/     # Scheduled payments
│   │   ├── freeze/                 # Account freeze management
│   │   ├── admin/                  # Admin dashboard & operations
│   │   └── health/                 # Health check endpoint
│   ├── jobs/
│   │   └── scheduledTransfer.job.ts # Background job for scheduled transfers
│   ├── prisma/
│   │   └── schema.prisma           # Database schema
│   ├── scripts/
│   │   └── seed-admin.ts           # Admin user seeder
│   └── generated/
│       └── prisma/                 # Generated Prisma client
├── .env.example                    # Environment template
├── ecosystem.config.js             # PM2 production config
├── nginx.conf                      # Nginx reverse proxy config
├── package.json
└── tsconfig.json
```

## 🗄️ Database Schema

### Core Models
- **User** - User accounts with authentication and role management
- **Wallet** - Digital wallets with balance tracking (Decimal precision)
- **Transaction** - Money transfer records with status tracking
- **MoneyRequest** - Payment requests with accept/reject workflow
- **SplitBill** - Group bill splitting with participants
- **SplitBillParticipant** - Individual participant records
- **ScheduledTransfer** - Future-dated transfers with automated execution
- **FreezeAuditLog** - Audit trail for account freeze actions
- **HealthCheck** - Database connectivity verification

### Key Features
- Decimal precision for all monetary values (18,2)
- Indexed queries for performance on transaction history
- Cascade deletes for data integrity
- Unique constraints for idempotency
- Audit logging for security operations

## 💻 Available Scripts

### Development
```bash
npm run dev              # Start development server with hot reload
npm run build            # Compile TypeScript to JavaScript
npm start                # Run production build
```

### Database
```bash
npm run db:generate      # Generate Prisma Client
npm run db:migrate       # Run database migrations (development)
npm run db:migrate:deploy # Run migrations (production)
npm run db:studio        # Open Prisma Studio GUI
npm run db:reset         # ⚠️ Reset database (deletes all data)
npm run seed:admin       # Create/reset admin user
```

### Production (PM2)
```bash
npm run start:pm2        # Start with PM2 process manager
npm run stop:pm2         # Stop PM2 process
npm run restart:pm2      # Restart PM2 process
npm run logs:pm2         # View application logs
npm run monit:pm2        # Monitor process metrics
```

## 🚀 Production Deployment

### Using PM2

PayBond includes PM2 configuration for production deployments with:
- Automatic restarts on crashes
- Cluster mode for multi-core utilization
- Log management and rotation
- Environment-specific configurations

```bash
# Build the project
npm run build

# Start with PM2
npm run start:pm2

# Monitor
npm run monit:pm2
```

### Using Docker (Optional)

Create a `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
RUN npx prisma generate
EXPOSE 5000
CMD ["npm", "start"]
```

### Nginx Reverse Proxy

A sample `nginx.conf` is included for reverse proxy setup. Configure it to:
- Handle SSL/TLS termination
- Serve static assets efficiently
- Load balance across PM2 instances
- Add security headers

## 🔐 Security Considerations

1. **Environment Variables**
   - Never commit `.env` to version control
   - Use strong random secrets for `JWT_SECRET`
   - Rotate secrets periodically

2. **Authentication**
   - Tokens expire based on `JWT_EXPIRES_IN` (default: 7 days)
   - Passwords are hashed with bcrypt (10 rounds)
   - Admin routes require `ADMIN` role

3. **Account Freezing**
   - Frozen accounts cannot perform financial operations
   - Read operations remain accessible
   - Full audit trail maintained

4. **Transaction Safety**
   - Idempotency keys prevent duplicate charges
   - Atomic database transactions for money transfers
   - Decimal precision prevents rounding errors

## 🧪 Testing

To test the API:

1. **Using API Documentation**
   - See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for all endpoints

2. **Using Postman/Thunder Client**
   - Import base URL: `http://localhost:5000/api/v1`
   - Register a user and copy the JWT token
   - Add token to Authorization header: `Bearer <token>`

3. **Using cURL**
   - See examples in API_DOCUMENTATION.md

## 🐛 Troubleshooting

### Common Issues

**"Cannot find module" errors**
```bash
npm install
npm run db:generate
```

**Database connection errors**
- Verify `DATABASE_URL` in `.env`
- Check database is accessible
- Run migrations: `npm run db:migrate`

**Token expired errors**
- Login again to get a fresh token
- Adjust `JWT_EXPIRES_IN` in `.env` if needed

**Transaction fails with 500 error**
- Ensure migrations are current: `npm run db:migrate`
- Check sender has sufficient balance
- Verify receiver ID exists

**Cannot find user to send money**
- Use `/users/search?q=<query>` endpoint to find users
- Search by name or email

**Account is frozen**
- Check status: `GET /freeze/status`
- Self-unfreeze: `POST /freeze/deactivate`
- Admin can unfreeze: `POST /admin/users/:userId/unfreeze`

## 📊 Performance Optimization

PayBond includes several performance optimizations:

- Database query indexing on frequently accessed columns
- Pagination for all list endpoints
- Efficient transaction history queries with sorted indexes
- Connection pooling with Prisma
- PM2 cluster mode for horizontal scaling

For more details, see [FRONTEND_OPTIMIZATION_GUIDE.md](./FRONTEND_OPTIMIZATION_GUIDE.md) and [PERFORMANCE_DIAGNOSIS.md](./PERFORMANCE_DIAGNOSIS.md).

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the ISC License.

## 👥 Authors

PayBond Development Team

## 🙏 Acknowledgments

- Built with [Express](https://expressjs.com/)
- Database ORM by [Prisma](https://www.prisma.io/)
- Authentication with [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken)
- Validation with [Zod](https://zod.dev/)
- Process management with [PM2](https://pm2.keymetrics.io/)

---

For detailed API documentation, see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)

For performance optimization guides, see [FRONTEND_OPTIMIZATION_GUIDE.md](./FRONTEND_OPTIMIZATION_GUIDE.md)
