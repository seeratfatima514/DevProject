import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const requiredEnv = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_PASSWORD', 'MYSQL_DATABASE'];
requiredEnv.forEach(varName => {
  if (!process.env[varName]) {
    console.error(`MISSING ENV VAR: ${varName} is required! Check .env.local`);
    process.exit(1);
  }
});

console.log('DB Config Loaded:', {
  host: process.env.MYSQL_HOST,
  user: process.env.MYSQL_USER,
  database: process.env.MYSQL_DATABASE,
  passwordSet: !!process.env.MYSQL_PASSWORD,
});

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export async function query(sql, params) {
  try {
    console.log('Executing query:', sql, 'with params:', params);
    const [results] = await pool.execute(sql, params);
    return results;
  } catch (error) {
    console.error('Database query error:', error.message, error.code);
    throw new Error(`Database query error: ${error.message}`);
  }
}

export async function getConnection() {
  try {
    console.log('Server: Attempting to connect to database with user:', process.env.MYSQL_USER);
    const connection = await pool.getConnection();
    console.log('Server: Database connection successful');
    return connection;
  } catch (error) {
    console.error('Server: Database connection error:', error.message, error.code);
    throw error;
  }
}

pool.query('SELECT 1')
  .then(() => console.log('Database connected successfully on startup'))
  .catch(err => {
    console.error('Database connection error on startup:', err.message);
    process.exit(1);
  });

export default pool;