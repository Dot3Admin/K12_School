import bcrypt from 'bcrypt';
import { Pool } from '@neondatabase/serverless';

// Database connection
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function setupTestUsers() {
  try {
    console.log('Setting up test users...');
    
    // Create test users
    const testUsers = [
      {
        id: 'user1082',
        username: 'user1082',
        password: await bcrypt.hash('student123', 10),
        firstName: '학생',
        lastName: '1082',
        userType: 'student',
        organizationName: 'LoBo University',
        status: '활성',
        upperCategory: '학교',
        lowerCategory: '학생',
        detailCategory: '학부생',
        language: 'ko'
      },
      {
        id: 'user1081',
        username: 'user1081',
        password: await bcrypt.hash('student123', 10),
        firstName: '학생',
        lastName: '1081',
        userType: 'student',
        organizationName: 'LoBo University',
        status: '활성',
        upperCategory: '학교',
        lowerCategory: '학생',
        detailCategory: '학부생',
        language: 'ko'
      },
      {
        id: 'admin',
        username: 'admin@lobo.edu',
        password: await bcrypt.hash('admin123', 10),
        firstName: '관리자',
        lastName: '',
        userType: 'admin',
        organizationName: 'LoBo University',
        status: '활성',
        upperCategory: '학교',
        lowerCategory: '관리',
        detailCategory: '시스템관리자',
        language: 'ko'
      }
    ];

    for (const user of testUsers) {
      try {
        // Check if user exists
        const existingUser = await pool.query('SELECT id FROM users WHERE id = $1', [user.id]);
        
        if (existingUser.rows.length === 0) {
          // Insert new user
          await pool.query(`
            INSERT INTO users (
              id, username, password, "firstName", "lastName", "userType", 
              "organizationName", status, "upperCategory", "lowerCategory", 
              "detailCategory", language, "createdAt", "updatedAt"
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
          `, [
            user.id, user.username, user.password, user.firstName, user.lastName,
            user.userType, user.organizationName, user.status, user.upperCategory,
            user.lowerCategory, user.detailCategory, user.language,
            new Date(), new Date()
          ]);
          console.log(`✓ Created user: ${user.username}`);
        } else {
          console.log(`• User already exists: ${user.username}`);
        }
      } catch (error) {
        console.error(`Error creating user ${user.username}:`, error);
      }
    }

    console.log('Test users setup complete!');
  } catch (error) {
    console.error('Error setting up test users:', error);
  } finally {
    await pool.end();
  }
}

setupTestUsers();