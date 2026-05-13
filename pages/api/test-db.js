import mysql from 'mysql2/promise';

export default async function handler(req, res) {
  try {
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    });

    const [rows] = await connection.execute('SELECT 1 + 1 AS result');
    await connection.end();

    res.status(200).json({ message: 'DB Connected!', result: rows[0].result });
  } catch (error) {
    console.error('DB Connection Error:', error);
    res.status(500).json({ error: error.message });
  }
}