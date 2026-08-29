#!/usr/bin/env tsx
/**
 * Seed script to create an admin user.
 * 
 * Usage:
 *   npm run seed:admin
 * 
 * Creates an admin with:
 *   - Email: admin@paybond.com
 *   - Password: admin123
 *   - Role: ADMIN
 * 
 * If the user already exists, updates their role to ADMIN.
 */

import { prisma } from '../prisma/client.js';
import bcrypt from 'bcryptjs';

async function seedAdmin() {
  const adminEmail = 'admin@paybond.com';
  const adminPassword = 'admin123';

  console.log('🌱 Seeding admin user...\n');

  try {
    // Check if admin already exists
    const existing = await prisma.user.findUnique({
      where: { email: adminEmail },
    });

    if (existing) {
      console.log(`📌 User ${adminEmail} already exists.`);
      
      if (existing.role === 'ADMIN') {
        console.log('✅ User is already an ADMIN. Nothing to do.\n');
      } else {
        // Promote to admin
        await prisma.user.update({
          where: { id: existing.id },
          data: { role: 'ADMIN' },
        });
        console.log('✅ User role updated to ADMIN.\n');
      }
    } else {
      // Create new admin user
      const hashedPassword = await bcrypt.hash(adminPassword, 10);

      const admin = await prisma.user.create({
        data: {
          email: adminEmail,
          password: hashedPassword,
          firstName: 'Admin',
          lastName: 'User',
          role: 'ADMIN',
          wallet: {
            create: {
              balance: 100000, // default balance
              currency: 'BDT',
            },
          },
        },
      });

      console.log('✅ Admin user created successfully!\n');
      console.log(`   ID:       ${admin.id}`);
      console.log(`   Email:    ${admin.email}`);
      console.log(`   Role:     ${admin.role}`);
      console.log(`   Password: ${adminPassword}`);
      console.log();
    }

    console.log('📋 Admin credentials:');
    console.log('   Email:    admin@paybond.com');
    console.log('   Password: admin123');
    console.log();
    console.log('🔐 You can now login via POST /api/v1/auth/login');
    console.log();

  } catch (error) {
    console.error('❌ Error seeding admin:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedAdmin();
